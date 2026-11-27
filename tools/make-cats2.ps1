# Cut the 18 cats out of the new sheet 1:1 — no redrawing, no recoloring.
# Silhouette = per-row scanline fill between the outermost strokes, then the real
# background pockets (leg gaps, tail notch) are carved back by a flood from the
# crop edges that cannot cross strokes (raw, or lum < 218).
# Same 240x280 canvas + feet baseline as before, so scene position/animation unchanged.
# Usage: powershell -ExecutionPolicy Bypass -File tools\make-cats2.ps1
$ErrorActionPreference = 'Stop'
$proj = Split-Path $PSScriptRoot -Parent
$out  = Join-Path $proj 'assets\cats'
New-Item -ItemType Directory -Force $out | Out-Null
$sheetPath = Join-Path $PSScriptRoot 'ref\cats-new.png'

Add-Type -AssemblyName System.Drawing
$cs = @'
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;

public class CatFactory2
{
    class Comp
    {
        public int MinX, MinY, MaxX, MaxY, Area, Ink;
        public int W { get { return MaxX - MinX + 1; } }
        public int H { get { return MaxY - MinY + 1; } }
        public double Cx { get { return (MinX + MaxX) / 2.0; } }
        public double Cy { get { return (MinY + MaxY) / 2.0; } }
    }

    static int W, H;
    static int[] Px;
    static bool[] Mask;

    static int R(int c) { return (c >> 16) & 255; }
    static int G(int c) { return (c >> 8) & 255; }
    static int B(int c) { return c & 255; }
    static double Lum(int c) { return 0.299 * R(c) + 0.587 * G(c) + 0.114 * B(c); }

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

    // strokes + patches: brown/tan things have B < 200 or are clearly dark
    static void ComputeMask()
    {
        Mask = new bool[W * H];
        for (int i = 0; i < W * H; i++)
        {
            int c = Px[i];
            if (B(c) < 200 || Lum(c) < 175) Mask[i] = true;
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
            if (label[i] != 0 || !Mask[i]) continue;
            next++;
            int head = 0, tail = 0;
            q[tail++] = i; label[i] = next;
            var c = new Comp { MinX = W, MinY = H, MaxX = -1, MaxY = -1 };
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
                    if (label[n] != 0 || !Mask[n]) continue;
                    label[n] = next; q[tail++] = n;
                }
            }
            list.Add(c);
        }
        return list;
    }

    static int Hex(int c) { return c & 0xFFFFFF; }

    public static void Run(string src, string outDir)
    {
        Load(src);
        ComputeMask();
        var all = Components();
        var cats = new List<Comp>();
        foreach (var c in all)
        {
            if (c.Area < 5000) continue;
            if (c.MaxX > 1600 && c.MinY > 1000) continue;
            cats.Add(c);
        }
        if (cats.Count != 18) throw new Exception("expected 18 cats, found " + cats.Count);

        cats.Sort((a, b) => a.Cy.CompareTo(b.Cy));
        var rows = new List<List<Comp>>();
        rows.Add(cats.GetRange(0, 7));
        rows.Add(cats.GetRange(7, 7));
        rows.Add(cats.GetRange(14, 4));
        foreach (var row in rows) row.Sort((a, b) => a.Cx.CompareTo(b.Cx));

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
                        raw[y * w + x] = Mask[(c.MinY + y) * W + c.MinX + x];

                // scanline fill between the outermost strokes of each row
                var sil = new bool[w * h];
                for (int y = 0; y < h; y++)
                {
                    int min = -1, max = -1;
                    for (int x = 0; x < w; x++) if (raw[y * w + x]) { if (min < 0) min = x; max = x; }
                    if (min < 0) continue;
                    for (int x = min; x <= max; x++) sil[y * w + x] = true;
                }

                // carve the real bg pockets (leg gaps, tail notch): flood from the crop
                // edges over sil pixels that are not boundary strokes (raw or lum < 218)
                var carved = new bool[w * h];
                var st = new Stack<int>();
                Action<int> push = i =>
                {
                    if (!sil[i] || carved[i] || raw[i]) return;
                    if (Lum(Px[(c.MinY + i % w) * W + c.MinX + i / w]) < 218) return;
                    carved[i] = true; st.Push(i);
                };
                for (int x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
                for (int y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
                while (st.Count > 0)
                {
                    int v = st.Pop();
                    int x = v % w, y = v / w;
                    int[] nb = { v - 1, v + 1, v - w, v + w };
                    for (int k = 0; k < 4; k++)
                    {
                        int nn = nb[k];
                        if (nn < 0 || nn >= w * h) continue;
                        if (k < 2 && (nn / w) != y) continue;
                        push(nn);
                    }
                }
                for (int i = 0; i < w * h; i++) if (carved[i]) sil[i] = false;
                for (int i = 0; i < w * h; i++) if (raw[i]) sil[i] = true;

                // 软边：填充区（描边之外的部分）按到边界的距离做 alpha 渐变，
                // 硬白块变成柔和的浅色晕；描边本体保持完全不透明
                var dist = new int[w * h];
                for (int i = 0; i < w * h; i++) dist[i] = (sil[i] && !raw[i]) ? 9999 : 0;
                for (int y = 0; y < h; y++)
                    for (int x = 0; x < w; x++)
                    {
                        int i = y * w + x;
                        if (dist[i] == 0) continue;
                        int m = dist[i];
                        if (x > 0 && dist[i - 1] + 3 < m) m = dist[i - 1] + 3;
                        if (y > 0 && dist[i - w] + 3 < m) m = dist[i - w] + 3;
                        if (x < w - 1 && dist[i + 1] + 3 < m) m = dist[i + 1] + 3;
                        if (y < h - 1 && dist[i + w] + 3 < m) m = dist[i + w] + 3;
                        dist[i] = m;
                    }
                for (int y = h - 1; y >= 0; y--)
                    for (int x = w - 1; x >= 0; x--)
                    {
                        int i = y * w + x;
                        if (dist[i] == 0) continue;
                        int m = dist[i];
                        if (x > 0 && dist[i - 1] + 3 < m) m = dist[i - 1] + 3;
                        if (y > 0 && dist[i - w] + 3 < m) m = dist[i - w] + 3;
                        if (x < w - 1 && dist[i + 1] + 3 < m) m = dist[i + 1] + 3;
                        if (y < h - 1 && dist[i + w] + 3 < m) m = dist[i + w] + 3;
                        dist[i] = m;
                    }

                var cut = new Bitmap(w, h, PixelFormat.Format32bppArgb);
                var bd = cut.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
                var buf = new int[w * h];
                for (int y = 0; y < h; y++)
                    for (int x = 0; x < w; x++)
                    {
                        int i = y * w + x;
                        if (!sil[i]) { buf[i] = 0; continue; }
                        int p = Px[(c.MinY + y) * W + c.MinX + x];
                        int a = raw[i] ? 255 : Math.Min(255, dist[i] * 30);
                        buf[i] = (a << 24) | Hex(p);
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
                Console.WriteLine(n.ToString("D2") + " " + w + "x" + h + " -> " + tw + "x" + th);
            }
    }
}
'@

Add-Type -TypeDefinition $cs -ReferencedAssemblies System.Drawing
[CatFactory2]::Run($sheetPath, $out)
Write-Host "OK 18 cats -> assets/cats"
