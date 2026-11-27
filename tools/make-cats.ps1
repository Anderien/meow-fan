# Cut the 24 cats out of the reference sheet, 1:1 — no redrawing, no recoloring.
# The cat silhouette is closed and hole-filled first, so white fur stays OPAQUE white
# instead of being mistaken for the paper background. Watermark outside the cats is dropped.
# Every cat is placed on the same 240x280 canvas, feet on the same baseline, so the scene
# position/animation stays unchanged.
# Usage: powershell -ExecutionPolicy Bypass -File tools\make-cats.ps1
$ErrorActionPreference = 'Stop'
$proj = Split-Path $PSScriptRoot -Parent
$out  = Join-Path $proj 'assets\cats'
New-Item -ItemType Directory -Force $out | Out-Null
$sheetPath = 'C:\Users\92481\AppData\Local\Temp\MicrosoftEdgeDownloads\9e740ed1-fb44-43c0-908c-6cef0ecacc9b\Easy Animal Drawing Templates for Cute Cat and Ragdoll Art.jpg'

Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;

public class CatFactory
{
    class Comp
    {
        public int Id, MinX, MinY, MaxX, MaxY, Area, Ink;
        public int W { get { return MaxX - MinX + 1; } }
        public int H { get { return MaxY - MinY + 1; } }
        public double Cx { get { return (MinX + MaxX) / 2.0; } }
        public double Cy { get { return (MinY + MaxY) / 2.0; } }
    }

    static int W, H;
    static int[] Px;

    static int R(int c) { return (c >> 16) & 255; }
    static int G(int c) { return (c >> 8) & 255; }
    static int B(int c) { return c & 255; }
    static double Lum(int c) { return 0.299 * R(c) + 0.587 * G(c) + 0.114 * B(c); }
    // Ink/fur is clearly darker than paper. The watermark sits around lum 234 and is warm
    // (R-B about 11), while the faint gray tail is neutral, so this keeps fur + tail and
    // drops the watermark.
    static bool InMask(int c)
    {
        double lum = Lum(c);
        if (lum < 222) return true;
        return Math.Abs(R(c) - B(c)) <= 5 && lum < 248;
    }

    static void Load(string src)
    {
        using (var bmp = new Bitmap(src))
        {
            W = bmp.Width; H = bmp.Height;
            Px = new int[W * H];
            var bd = bmp.LockBits(new Rectangle(0, 0, W, H), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
            for (int y = 0; y < H; y++)
                Marshal.Copy(IntPtr.Add(bd.Scan0, y * bd.Stride), Px, y * W, W);
            bmp.UnlockBits(bd);
        }
    }

    static List<Comp> Components()
    {
        var label = new int[W * H];
        var list = new List<Comp>();
        var q = new int[W * H];
        int next = 0;
        for (int i = 0; i < W * H; i++)
        {
            if (label[i] != 0 || !InMask(Px[i])) continue;
            next++;
            int head = 0, tail = 0;
            q[tail++] = i; label[i] = next;
            var c = new Comp { Id = next, MinX = W, MinY = H, MaxX = -1, MaxY = -1 };
            while (head < tail)
            {
                int v = q[head++];
                int x = v % W, y = v / W;
                c.Area++;
                if (Lum(Px[v]) < 150) c.Ink++;
                if (x < c.MinX) c.MinX = x;
                if (x > c.MaxX) c.MaxX = x;
                if (y < c.MinY) c.MinY = y;
                if (y > c.MaxY) c.MaxY = y;
                int[] nb = { v - 1, v + 1, v - W, v + W };
                for (int k = 0; k < 4; k++)
                {
                    int n = nb[k];
                    if (n < 0 || n >= W * H) continue;
                    if (k < 2 && (n / W) != y) continue;
                    if (label[n] != 0 || !InMask(Px[n])) continue;
                    label[n] = next; q[tail++] = n;
                }
            }
            list.Add(c);
        }
        return list;
    }

    static bool[] Dilate(bool[] m, int w, int h, int r)
    {
        var o = new bool[w * h];
        for (int y = 0; y < h; y++)
            for (int x = 0; x < w; x++)
            {
                if (!m[y * w + x]) continue;
                for (int dy = -r; dy <= r; dy++)
                {
                    int yy = y + dy; if (yy < 0 || yy >= h) continue;
                    for (int dx = -r; dx <= r; dx++)
                    {
                        int xx = x + dx; if (xx < 0 || xx >= w) continue;
                        o[yy * w + xx] = true;
                    }
                }
            }
        return o;
    }

    static bool[] Erode(bool[] m, int w, int h, int r)
    {
        var o = new bool[w * h];
        for (int y = 0; y < h; y++)
            for (int x = 0; x < w; x++)
            {
                if (!m[y * w + x]) continue;
                bool keep = true;
                for (int dy = -r; dy <= r && keep; dy++)
                {
                    int yy = y + dy;
                    if (yy < 0 || yy >= h) { keep = false; break; }
                    for (int dx = -r; dx <= r; dx++)
                    {
                        int xx = x + dx;
                        if (xx < 0 || xx >= w) { keep = false; break; }
                        if (!m[yy * w + xx]) { keep = false; break; }
                    }
                }
                o[y * w + x] = keep;
            }
        return o;
    }

    static bool[] FillHoles(bool[] mask, int w, int h)
    {
        var outside = new bool[w * h];
        var st = new Stack<int>();
        Action<int, int> seed = (x, y) =>
        {
            int i = y * w + x;
            if (outside[i] || mask[i]) return;
            outside[i] = true; st.Push(i);
        };
        for (int x = 0; x < w; x++) { seed(x, 0); seed(x, h - 1); }
        for (int y = 0; y < h; y++) { seed(0, y); seed(w - 1, y); }
        while (st.Count > 0)
        {
            int v = st.Pop();
            int x = v % w, y = v / w;
            if (x > 0) seed(x - 1, y);
            if (x < w - 1) seed(x + 1, y);
            if (y > 0) seed(x, y - 1);
            if (y < h - 1) seed(x, y + 1);
        }
        var filled = new bool[w * h];
        for (int i = 0; i < w * h; i++) filled[i] = !outside[i];
        return filled;
    }

    // close small gaps in the outline, then fill the large enclosed areas (the white fur).
    // Tiny holes (the gap inside the curled tail) stay transparent, like the paper they are.
    static bool[] Silhouette(bool[] raw, bool[] dark, int w, int h)
    {
        var closed = Dilate(raw, w, h, 3);
        var outside = new bool[w * h];
        var st = new Stack<int>();
        Action<int, int> seed = (x, y) =>
        {
            int i = y * w + x;
            if (outside[i] || closed[i]) return;
            outside[i] = true; st.Push(i);
        };
        for (int x = 0; x < w; x++) { seed(x, 0); seed(x, h - 1); }
        for (int y = 0; y < h; y++) { seed(0, y); seed(w - 1, y); }
        while (st.Count > 0)
        {
            int v = st.Pop();
            int x = v % w, y = v / w;
            if (x > 0) seed(x - 1, y);
            if (x < w - 1) seed(x + 1, y);
            if (y > 0) seed(x, y - 1);
            if (y < h - 1) seed(x, y + 1);
        }

        var filled = new bool[w * h];
        Array.Copy(closed, filled, w * h);

        // label every enclosed hole, keep the big ones (fur), drop the small ones (tail loop)
        var seen = new bool[w * h];
        var q = new int[w * h];
        for (int i = 0; i < w * h; i++)
        {
            if (outside[i] || closed[i] || seen[i]) continue;
            int head = 0, tail = 0;
            q[tail++] = i; seen[i] = true;
            int area = 0;
            while (head < tail)
            {
                int v = q[head++]; area++;
                int x = v % w, y = v / w;
                int[] nb = { v - 1, v + 1, v - w, v + w };
                for (int k = 0; k < 4; k++)
                {
                    int n = nb[k];
                    if (n < 0 || n >= w * h) continue;
                    if (k < 2 && (n / w) != y) continue;
                    if (seen[n] || outside[n] || closed[n]) continue;
                    seen[n] = true; q[tail++] = n;
                }
            }
            if (area >= 800)
                for (int k = 0; k < tail; k++) filled[q[k]] = true;
        }
        var sil = Erode(filled, w, h, 3);

        // JPEG ringing leaves tiny opaque specks around the outline — keep only real islands
        var keep = new bool[w * h];
        var done = new bool[w * h];
        var q2 = new int[w * h];
        for (int i = 0; i < w * h; i++)
        {
            if (!sil[i] || done[i]) continue;
            int head = 0, tail = 0;
            q2[tail++] = i; done[i] = true;
            while (head < tail)
            {
                int v = q2[head++];
                int x = v % w, y = v / w;
                int[] nb = { v - 1, v + 1, v - w, v + w };
                for (int k = 0; k < 4; k++)
                {
                    int n = nb[k];
                    if (n < 0 || n >= w * h) continue;
                    if (k < 2 && (n / w) != y) continue;
                    if (done[n] || !sil[n]) continue;
                    done[n] = true; q2[tail++] = n;
                }
            }
            if (tail >= 150)
                for (int k = 0; k < tail; k++) keep[q2[k]] = true;
        }
        return keep;
    }

    static int Hex(int c) { return c & 0xFFFFFF; }

    public static void Run(string src, string outDir)
    {
        Load(src);
        var all = Components();
        var cats = new List<Comp>();
        foreach (var c in all) if (c.Area > 300 && c.Ink > 60) cats.Add(c);

        // the reference has deliberate gaps in the outline and a very faint tail, so one
        // cat can arrive as several pieces — glue pieces that sit within 6px of each other
        bool joined = true;
        while (joined)
        {
            joined = false;
            for (int i = 0; i < cats.Count && !joined; i++)
                for (int j = i + 1; j < cats.Count; j++)
                {
                    var a = cats[i]; var b = cats[j];
                    if (b.MinX > a.MaxX + 6 || a.MinX > b.MaxX + 6) continue;
                    if (b.MinY > a.MaxY + 6 || a.MinY > b.MaxY + 6) continue;
                    a.MinX = Math.Min(a.MinX, b.MinX); a.MaxX = Math.Max(a.MaxX, b.MaxX);
                    a.MinY = Math.Min(a.MinY, b.MinY); a.MaxY = Math.Max(a.MaxY, b.MaxY);
                    a.Area += b.Area; a.Ink += b.Ink;
                    cats.RemoveAt(j);
                    joined = true;
                    break;
                }
        }
        if (cats.Count != 24) throw new Exception("expected 24 cats, found " + cats.Count);

        // 4 columns x 6 rows: sort by row band, then by x
        cats.Sort((a, b) => a.Cy.CompareTo(b.Cy));
        var rows = new List<List<Comp>>();
        for (int r = 0; r < 6; r++)
        {
            var row = cats.GetRange(r * 4, 4);
            row.Sort((a, b) => a.Cx.CompareTo(b.Cx));
            rows.Add(row);
        }

        int maxW = 0, maxH = 0;
        foreach (var row in rows) foreach (var c in row) { if (c.W > maxW) maxW = c.W; if (c.H > maxH) maxH = c.H; }
        double scale = Math.Min(220.0 / maxW, 200.0 / maxH);
        const int BASE_Y = 244;

        int n = 0;
        foreach (var row in rows)
            foreach (var c in row)
            {
                n++;
                int w = c.W, h = c.H;
                var raw = new bool[w * h];
                for (int y = 0; y < h; y++)
                    for (int x = 0; x < w; x++)
                    {
                        int p = Px[(c.MinY + y) * W + c.MinX + x];
                        raw[y * w + x] = InMask(p);
                    }

                var sil = Silhouette(raw, w, h);
                var cut = new Bitmap(w, h, PixelFormat.Format32bppArgb);
                var bd = cut.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
                var buf = new int[w * h];
                for (int y = 0; y < h; y++)
                    for (int x = 0; x < w; x++)
                    {
                        int i = y * w + x;
                        if (!sil[i]) { buf[i] = 0; continue; }
                        int p = Px[(c.MinY + y) * W + c.MinX + x];
                        buf[i] = unchecked((int)0xFF000000) | Hex(p);
                    }
                Marshal.Copy(buf, 0, bd.Scan0, buf.Length);
                cut.UnlockBits(bd);

                int tw = (int)Math.Round(w * scale), th = (int)Math.Round(h * scale);
                var canvas = new Bitmap(240, 280, PixelFormat.Format32bppArgb);
                using (var g = Graphics.FromImage(canvas))
                {
                    g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                    g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                    g.Clear(Color.Transparent);
                    g.DrawImage(cut, new Rectangle((240 - tw) / 2, BASE_Y - th, tw, th));
                }
                canvas.Save(Path.Combine(outDir, "cat-" + n.ToString("D2") + ".png"), ImageFormat.Png);
                canvas.Dispose();
                cut.Dispose();
                Console.WriteLine(n.ToString("D2") + " " + w + "x" + h + " -> " + tw + "x" + th + " @" + ((240 - tw) / 2) + "," + (BASE_Y - th));
            }
    }
}
'@ -ReferencedAssemblies System.Drawing

[CatFactory]::Run($sheetPath, $out)
Write-Host "OK 24 cats (1:1 cut, opaque fur) -> assets/cats"
