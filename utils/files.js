/* 照片走本地文件系统，不受 storage 1MB 单键限制 */

function ensureDir(fsm) {
  return new Promise(res => {
    fsm.mkdir({ dirPath: wx.env.USER_DATA_PATH + '/photos', recursive: true, complete: () => res() });
  });
}

/* 选一张照片（相册或相机），拷进用户目录，返回本地路径；取消返回 null */
function pickPhoto() {
  return new Promise(res => {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: rs => {
        const f = rs.tempFiles && rs.tempFiles[0];
        if (!f) { res(null); return; }
        const fsm = wx.getFileSystemManager();
        ensureDir(fsm).then(() => {
          const dest = wx.env.USER_DATA_PATH + '/photos/' + Date.now() + '.jpg';
          fsm.copyFile({
            srcPath: f.tempFilePath,
            destPath: dest,
            success: () => res(dest),
            fail: () => res(f.tempFilePath)
          });
        });
      },
      fail: () => res(null)
    });
  });
}

function removePhoto(p) {
  if (p && p.indexOf(wx.env.USER_DATA_PATH) === 0) {
    try { wx.getFileSystemManager().unlinkSync(p); } catch (e) { /* 文件可能已不存在 */ }
  }
}

module.exports = { pickPhoto, removePhoto };
