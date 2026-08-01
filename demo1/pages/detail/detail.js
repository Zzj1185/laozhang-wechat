// pages/detail/detail.js
const db = wx.cloud.database()
const purchaseCollection = db.collection('purchases')

Page({
  data: {
    purchaseId: '',
    purchaseInfo: {}
  },

  onLoad(options) {
    this.setData({
      purchaseId: options.id
    })
    this.loadPurchaseDetail()
  },

  // 加载购买信息详情
  loadPurchaseDetail() {
    wx.showLoading({
      title: '加载中...',
    })

    purchaseCollection.doc(this.data.purchaseId).get()
      .then(res => {
        wx.hideLoading()
        // 处理数据，确保格式正确
        const purchaseInfo = res.data;
        
        // 确保images是数组
        if (!Array.isArray(purchaseInfo.images)) {
          purchaseInfo.images = [];
        }
        
        // 确保videos是数组并处理格式
        if (purchaseInfo.videos && Array.isArray(purchaseInfo.videos)) {
          purchaseInfo.videos = purchaseInfo.videos.map((video, index) => {
            if (typeof video === 'string') {
              return { 
                src: video, 
                poster: '',
                title: `视频 ${index + 1}`
              };
            }
            return {
              src: video.src || '',
              poster: video.poster || '',
              title: video.title || `视频 ${index + 1}`
            };
          }).filter(video => video.src); // 过滤无效视频
        } else {
          purchaseInfo.videos = []; // 确保是数组
        }
        
        this.setData({
          purchaseInfo: purchaseInfo
        })
        
        // 将云存储的fileID转换为可播放的临时URL（适用于视频与封面）
        try {
          const fileIdList = [];
          if (purchaseInfo && Array.isArray(purchaseInfo.videos)) {
            purchaseInfo.videos.forEach(v => {
              if (v && v.src && /^cloud:\/\//.test(v.src)) fileIdList.push(v.src);
              if (v && v.poster && /^cloud:\/\//.test(v.poster)) fileIdList.push(v.poster);
            });
          }

          if (fileIdList.length > 0) {
            wx.cloud.getTempFileURL({ fileList: fileIdList })
              .then(r => {
                const map = {};
                (r.fileList || []).forEach(it => {
                  if (it.fileID && it.tempFileURL) map[it.fileID] = it.tempFileURL;
                });

                const updated = (this.data.purchaseInfo.videos || []).map(v => ({
                  src: map[v.src] || v.src,
                  poster: v.poster ? (map[v.poster] || v.poster) : '',
                  title: v.title || ''
                }));
                this.setData({
                  'purchaseInfo.videos': updated
                });
              })
              .catch(convErr => {
                console.warn('获取视频临时URL失败，将尝试使用原路径播放:', convErr);
              });
          }
        } catch (convCatch) {
          console.warn('视频地址转换时发生异常:', convCatch);
        }
      })
      .catch(err => {
        wx.hideLoading()
        console.error('获取详情失败：', err)
        wx.showToast({
          title: '加载失败',
          icon: 'none'
        })
      })
  },

  // 预览图片
  previewImage(e) {
    const url = e.currentTarget.dataset.url
    const images = this.data.purchaseInfo.images || []
    wx.previewImage({
      current: url,
      urls: images
    })
  },

  // 预览视频 - 使用微信官方的预览媒体API，更稳定可靠
  previewVideo(e) {
    const { video, index } = e.currentTarget.dataset || {};
    const videoIndex = typeof index === 'number' ? index : parseInt(index, 10);
    
    try {
      // 验证视频数据
      if (!video || (!video.src && typeof video !== 'string')) {
        wx.showToast({
          title: '视频数据无效',
          icon: 'none'
        });
        return;
      }
      
      // 获取所有视频列表
      const videos = this.data.purchaseInfo.videos || [];
      
      // 转换为wx.previewMedia需要的格式
      const mediaList = videos.map(item => ({
        url: typeof item === 'string' ? item : (item.src || ''),
        type: 'video',
        poster: typeof item === 'string' ? '' : (item.poster || '/images/video-placeholder.png')
      })).filter(item => item.url); // 过滤无效视频

      // 如果仍然包含 cloud:// 的地址，先转换为可播放的临时URL再预览
      try {
        const needConvert = mediaList.some(m => /^cloud:\/\//.test(m.url) || (m.poster && /^cloud:\/\//.test(m.poster)));
        if (needConvert) {
          const ids = [];
          mediaList.forEach(m => {
            if (/^cloud:\/\//.test(m.url)) ids.push(m.url);
            if (m.poster && /^cloud:\/\//.test(m.poster)) ids.push(m.poster);
          });
          wx.cloud.getTempFileURL({ fileList: ids })
            .then(r => {
              const map = {};
              (r.fileList || []).forEach(it => { if (it.fileID && it.tempFileURL) map[it.fileID] = it.tempFileURL; });
              const converted = mediaList.map(m => ({
                url: map[m.url] || m.url,
                type: 'video',
                poster: m.poster ? (map[m.poster] || m.poster) : ''
              }));
              const currentIndex = Math.max(0, Math.min(videoIndex, converted.length - 1));
              wx.previewMedia({
                sources: converted,
                current: currentIndex,
                showmenu: true,
                success: res => { console.log('视频预览成功1:', res); },
                fail: err => {
                  console.error('视频预览失败:', err);
                  wx.showToast({ title: '视频预览失败，请重试', icon: 'none' });
                }
              });
            })
            .catch(err2 => {
              console.warn('临时URL获取失败，尝试原路径预览:', err2);
              const currentIndex = Math.max(0, Math.min(videoIndex, mediaList.length - 1));
              wx.previewMedia({
                sources: mediaList,
                current: currentIndex,
                showmenu: true
              });
            });
          return;
        }
      } catch (convErr) {
        console.warn('预览前转换异常，将继续尝试原路径:', convErr);
      }

      // 验证转换后的媒体列表
      if (!mediaList.length) {
        wx.showToast({
          title: '没有可预览的视频',
          icon: 'none'
        });
        return;
      }
      
      // 验证当前索引
      const currentIndex = Math.max(0, Math.min(videoIndex, mediaList.length - 1));
      
      // 调用微信官方的预览媒体API
      wx.previewMedia({
        sources: mediaList,
        current: currentIndex,
        showmenu: true,
        success: res => {
          console.log('视频预览成功:', res);
        },
        fail: err => {
          console.error('视频预览失败:', err);
          wx.showToast({
            title: '视频预览失败，请重试',
            icon: 'none'
          });
        }
      });
    } catch (error) {
      console.error('预览视频时发生错误:', error);
      wx.showToast({
        title: '视频预览失败',
        icon: 'none'
      });
    }
  },

  // 删除购买信息
  deletePurchase() {
    wx.showModal({
      title: '确认删除',
      content: '确定要删除这条购买信息吗？',
      success: res => {
        if (res.confirm) {
          wx.showLoading({
            title: '删除中...',
          })

          // 先删除云存储中的文件
          const { images, videos } = this.data.purchaseInfo
          const deletePromises = []

          if (images && images.length > 0) {
            deletePromises.push(wx.cloud.deleteFile({
              fileList: images
            }))
          }

          if (videos && videos.length > 0) {
            // 提取视频的src链接（如果是对象格式）
            const videoUrls = videos.map(video => 
              typeof video === 'string' ? video : video.src
            ).filter(url => url);
            
            if (videoUrls.length > 0) {
              deletePromises.push(wx.cloud.deleteFile({
                fileList: videoUrls
              }))
            }
          }

          // 执行删除操作
          Promise.all(deletePromises)
            .then(() => {
              // 删除数据库记录
              return purchaseCollection.doc(this.data.purchaseId).remove()
            })
            .then(() => {
              wx.hideLoading()
              wx.showToast({
                title: '删除成功',
                icon: 'success'
              })
              
              // 返回上一页
              setTimeout(() => {
                wx.navigateBack()
              }, 1500)
            })
            .catch(err => {
              wx.hideLoading()
              console.error('删除失败：', err)
              wx.showToast({
                title: '删除失败',
                icon: 'none'
              })
            })
        }
      }
    })
  },

  // 编辑购买信息
  editPurchase() {
    wx.showToast({
      title: '编辑功能开发中',
      icon: 'none'
    })
    // 实际项目中应该跳转到编辑页面
    // wx.navigateTo({
    //   url: `/pages/edit/edit?id=${this.data.purchaseId}`
    // })
  },

  onUnload() {
    // 页面卸载时停止播放
    if (this.videoContext) {
      this.videoContext.stop();
    }
  },

  onHide() {
    // 页面隐藏时的清理工作
    console.log('页面隐藏');
  }
})
