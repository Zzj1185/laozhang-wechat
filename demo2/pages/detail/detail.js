// pages/detail/detail.js
const db = wx.cloud.database()
const purchaseCollection = db.collection('purchases')

Page({
  data: {
    purchaseId: '',
    purchaseInfo: {},
    showVideoPreview: false,
    currentVideo: null,
    currentVideoIndex: 0,
    videoContext: null,
    videoLoaded: false  // 视频加载状态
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
        // 确保videos数组中的每个元素都是对象格式
        const purchaseInfo = res.data;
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

  // 预览视频
  previewVideo(e) {
    console.log(e,88);
    const { video, index } = e.currentTarget.dataset;
    
    // 验证视频数据
    if (!video || (!video.src && typeof video !== 'string')) {
      wx.showToast({
        title: '视频数据无效',
        icon: 'none'
      });
      return;
    }
    
    const videoData = typeof video === 'string' ? { 
      src: video, 
      title: `视频 ${index + 1}` 
    } : video;
    
    // 验证视频地址
    if (!videoData.src) {
      wx.showToast({
        title: '视频地址无效',
        icon: 'none'
      });
      return;
    }
    
    this.setData({
      showVideoPreview: true,
      currentVideo: videoData,
      currentVideoIndex: index,
      videoLoaded: false  // 重置加载状态
    }, () => {
      this.createVideoContext();
    });
  },

  // 创建视频上下文
  createVideoContext() {
    // 使用选择器确保组件已渲染
    const query = wx.createSelectorQuery();
    query.select('#previewVideoPlayer').fields({ node: true }, res => {
      if (res.node) {
        this.videoContext = wx.createVideoContext('previewVideoPlayer');
        if (this.videoContext) {
          this.videoContext.play();
        } else {
          console.error('创建视频上下文失败');
          wx.showToast({
            title: '视频加载失败',
            icon: 'none'
          });
        }
      } else {
        // 重试机制
        setTimeout(() => {
          this.createVideoContext();
        }, 100);
      }
    }).exec();
  },

  // 播放上一个视频
  playPrevVideo() {
    if (this.data.currentVideoIndex > 0) {
      const newIndex = this.data.currentVideoIndex - 1;
      this.switchVideo(newIndex);
    }
  },

  // 播放下一个视频
  playNextVideo() {
    const videos = this.data.purchaseInfo.videos || [];
    if (this.data.currentVideoIndex < videos.length - 1) {
      const newIndex = this.data.currentVideoIndex + 1;
      this.switchVideo(newIndex);
    }
  },

  // 切换视频
  switchVideo(index) {
    if (this.videoContext) {
      this.videoContext.stop();
    }
    
    const videos = this.data.purchaseInfo.videos || [];
    if (!videos[index]) {
      wx.showToast({
        title: '视频不存在',
        icon: 'none'
      });
      return;
    }
    
    const videoData = videos[index];
    
    this.setData({
      currentVideoIndex: index,
      currentVideo: videoData,
      videoLoaded: false  // 重置加载状态
    }, () => {
      this.createVideoContext();
    });
  },

  // 关闭视频预览
  closeVideoPreview() {
    if (this.videoContext) {
      this.videoContext.stop();
    }
    this.setData({
      showVideoPreview: false,
      currentVideo: null,
      currentVideoIndex: 0,
      videoLoaded: false
    });
  },

  // 视频事件处理
  onVideoPlay() {
    console.log('视频开始播放');
  },

  onVideoPause() {
    console.log('视频暂停');
  },

  onVideoEnd() {
    console.log('视频播放结束');
    // 自动播放下一个视频
    const videos = this.data.purchaseInfo.videos || [];
    if (this.data.currentVideoIndex < videos.length - 1) {
      this.playNextVideo();
    }
  },

  // 视频加载完成
  onVideoLoaded() {
    this.setData({
      videoLoaded: true
    });
  },
  
  // 视频错误处理
  onVideoError(e) {
    console.error('视频播放错误:', e.detail);
    this.setData({
      videoLoaded: true
    });
    wx.showToast({
      title: '视频播放失败',
      icon: 'none'
    });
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
    // 页面隐藏时暂停播放
    if (this.videoContext) {
      this.videoContext.pause();
    }
  }
})