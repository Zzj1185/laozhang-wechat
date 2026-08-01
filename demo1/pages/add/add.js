// pages/add/add.js
const db = wx.cloud.database()
const purchaseCollection = db.collection('purchases')

Page({
  data: {
    currentDate: '',
    selectedDate: '',
    mediaList: [], // 统一存储图片和视频，包含type和path信息
    address: '' // 用于绑定地址输入框的值
  },

  onLoad() {
    // 设置当前日期为默认值
    const today = new Date()
    const year = today.getFullYear()
    const month = (today.getMonth() + 1).toString().padStart(2, '0')
    const day = today.getDate().toString().padStart(2, '0')
    const defaultDate = `${year}-${month}-${day}`

    this.setData({
      currentDate: defaultDate,
      selectedDate: defaultDate
    })
  },

  // 地址输入事件处理
  onAddressInput(e) {
    this.setData({
      address: e.detail.value
    })
  },

  // 获取当前位置并解析地址
  getLocation() {
    console.log('触发了获取位置功能')
    
    wx.showLoading({
      title: '正在获取位置...',
    })
    
    // 先检查是否有位置权限
    wx.getSetting({
      success: (res) => {
        if (!res.authSetting['scope.userLocation']) {
          // 申请位置权限
          wx.authorize({
            scope: 'scope.userLocation',
            success: () => {
              // 授权成功后调用选择位置API
              this.chooseUserLocation()
            },
            fail: () => {
              wx.hideLoading()
              wx.showModal({
                title: '需要授权',
                content: '请在设置中允许小程序获取您的位置信息',
                success: modalRes => {
                  if (modalRes.confirm) {
                    wx.openSetting()
                  }
                }
              })
            }
          })
        } else {
          // 已经有位置权限，直接调用选择位置API
          this.chooseUserLocation()
        }
      },
      fail: (err) => {
        wx.hideLoading()
        console.error('检查位置权限失败:', err)
        wx.showToast({
          title: '获取权限失败',
          icon: 'none'
        })
      }
    })
  },
  
  // 选择用户位置的功能函数
  chooseUserLocation() {
    wx.chooseLocation({
      success: res => {
        wx.hideLoading()
        console.log('获取位置成功:', res)
        // 拼接地址信息
        const locationAddress = res.address + (res.name ? ' ' + res.name : '')
        this.setData({
          address: locationAddress
        })
        // 显示成功提示
        wx.showToast({
          title: '地址获取成功',
          icon: 'success',
          duration: 1500
        })
      },
      fail: err => {
        wx.hideLoading()
        console.error('获取位置失败:', err)
        // 用户取消选择位置不算错误
        if (err.errMsg !== 'chooseLocation:fail cancel') {
          wx.showToast({
            title: '获取位置失败: ' + err.errMsg,
            icon: 'none',
            duration: 3000
          })
          // 如果是因为用户拒绝授权，可以引导用户打开权限
          if (err.errMsg.includes('auth deny')) {
            setTimeout(() => {
              wx.showModal({
                title: '需要授权',
                content: '请在设置中允许小程序获取您的位置信息',
                success: modalRes => {
                  if (modalRes.confirm) {
                    wx.openSetting()
                  }
                }
              })
            }, 1000)
          }
        }
      }
    })
  },

  // 格式化视频时长
  durationFormat(duration) {
    if (!duration || isNaN(duration)) {
      return '00:00'
    }
    
    const seconds = Math.floor(duration)
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60
    
    return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`
  },

  // 日期选择变化
  onDateChange(e) {
    this.setData({
      selectedDate: e.detail.value
    })
  },

  // 选择媒体（图片或视频）
  chooseMedia() {
    // 最多选择5个媒体文件
    const maxCount = 5
    const remaining = maxCount - this.data.mediaList.length

    if (remaining <= 0) {
      wx.showToast({
        title: '最多只能选择5个媒体文件',
        icon: 'none'
      })
      return
    }

    wx.chooseMedia({
      count: remaining, // 剩余可选择数量
      mediaType: ['image', 'video'], // 支持图片和视频
      sourceType: ['album', 'camera'], // 支持相册和相机
      maxDuration: 60, // 视频最大时长(秒)
      camera: 'back', // 默认后置摄像头
      sizeType: ['original', 'compressed'], // 图片支持原图/压缩
      success: res => {
        console.log(res, "res");
        // 检查返回结果是否有效
        if (res.tempFiles && res.tempFiles.length > 0) {
          // 将新选择的媒体添加到现有列表
          const newMediaList = [...this.data.mediaList, ...res.tempFiles]
          console.log(newMediaList, "newMediaList");
          this.setData({
            mediaList: newMediaList
          })
        }
      },
      fail: err => {
        console.error('选择媒体失败:', err)
        wx.showToast({
          title: '选择媒体失败',
          icon: 'none'
        })
      }
    })
  },

  // 删除媒体文件
  removeMedia(e) {
    const index = e.currentTarget.dataset.index
    const mediaList = [...this.data.mediaList]
    mediaList.splice(index, 1)
    this.setData({
      mediaList
    })
  },

  // 上传文件到云存储
  uploadFiles() {
    return new Promise((resolve, reject) => {
      if (!this.data.mediaList || this.data.mediaList.length === 0) {
        resolve({
          images: [],
          videos: []
        })
        return
      }

      const uploadPromises = []

      this.data.mediaList.forEach((media, index) => {
        // 验证文件路径有效性
        if (!media.tempFilePath || typeof media.tempFilePath !== 'string') {
          console.error(`第${index+1}个媒体文件路径无效:`, media)
          return
        }

        try {
          // 确定文件类型和扩展名（增强视频识别）
          const isVideoByExt = /\.(mp4|mov|m4v|3gp|avi|wmv|mkv)$/i.test(media.tempFilePath)
          const fileType = media.fileType || (isVideoByExt ? 'video' : 'image')
          const extName = media.tempFilePath.split('.').pop().toLowerCase()
          const timestamp = Date.now()
          
          if (fileType === 'video') {
            // 对于视频，需要同时上传视频文件和海报
            const videoCloudPath = `${fileType}s/${timestamp}-video-${index}.${extName}`
            
            // 创建视频上传Promise
            const videoUploadPromise = wx.cloud.uploadFile({
              cloudPath: videoCloudPath,
              filePath: media.tempFilePath
            }).then(res => {
              if (!res.fileID) {
                throw new Error(`上传第${index+1}个视频文件失败，未返回fileID`)
              }
              return res.fileID
            })

            // 如果有视频缩略图，也上传缩略图作为海报
            if (media.thumbTempFilePath) {
              const posterExtName = media.thumbTempFilePath.split('.').pop().toLowerCase()
              const posterCloudPath = `${fileType}s/${timestamp}-poster-${index}.${posterExtName}`
              
              uploadPromises.push(
                Promise.all([videoUploadPromise, 
                  wx.cloud.uploadFile({
                    cloudPath: posterCloudPath,
                    filePath: media.thumbTempFilePath
                  }).then(res => {
                    if (!res.fileID) {
                      throw new Error(`上传第${index+1}个视频海报失败，未返回fileID`)
                    }
                    return res.fileID
                  })
                ]).then(([videoFileID, posterFileID]) => {
                  return {
                    type: fileType,
                    fileID: videoFileID,
                    posterFileID: posterFileID
                  }
                })
              )
            } else {
              // 如果没有缩略图，使用默认海报（在详情页中有占位图）
              uploadPromises.push(
                videoUploadPromise.then(videoFileID => {
                  return {
                    type: fileType,
                    fileID: videoFileID,
                    posterFileID: '' // 留空表示使用默认海报
                  }
                })
              )
            }
          } else {
            // 对于图片，直接上传
            const cloudPath = `${fileType}s/${timestamp}-${index}.${extName}`
            
            uploadPromises.push(
              wx.cloud.uploadFile({
                cloudPath: cloudPath,
                filePath: media.tempFilePath // 直接使用文件路径
              }).then(res => {
                if (!res.fileID) {
                  throw new Error(`上传第${index+1}个文件失败，未返回fileID`)
                }
                return {
                  type: fileType,
                  fileID: res.fileID
                }
              })
            )
          }
        } catch (err) {
          console.error(`处理第${index+1}个媒体文件时出错:`, err)
          reject(err)
        }
      })

      // 等待所有上传完成
      if (uploadPromises.length === 0) {
        console.warn('没有生成任何上传任务，返回空媒体结果。mediaList =', this.data.mediaList)
        resolve({ images: [], videos: [] })
        return
      }

      // 分类处理上传结果
      Promise.all(uploadPromises)
        .then(results => {
          console.log('上传完成，结果：', results)
          const images = results
            .filter(item => item.type === 'image')
            .map(item => item.fileID)

          const videos = results
            .filter(item => item.type === 'video')
            .map(item => ({
              src: item.fileID,
              poster: item.posterFileID || ''
            }))

          resolve({
            images,
            videos
          })
        })
        .catch(err => {
          console.error('上传过程发生错误：', err)
          reject(err)
        })
    })
  },

  // 提交表单
  async submitForm(e) {
    const formData = e.detail.value
    
    // 表单验证
    if (!formData.userName || !formData.product || !formData.price || !formData.date) {
      wx.showToast({
        title: '带*的为必填项',
        icon: 'none'
      })
      return
    }

    wx.showLoading({
      title: '保存中...',
    })

    try {
      // 上传媒体文件
      const { images, videos } = await this.uploadFiles()
      console.log('待保存媒体：', { images, videos })
      
      // 保存数据到数据库
      await purchaseCollection.add({
        data: {
          userName: formData.userName,
          product: formData.product,
          price: Number(formData.price),
          date: formData.date,
          contact: formData.contact || '',
          address: this.data.address || formData.address || '', // 优先使用数据绑定的address值
          images: images,
          videos: videos,
          createTime: db.serverDate() // 服务器时间
        }
      })

      wx.hideLoading()
      wx.showToast({
        title: '保存成功',
        icon: 'success'
      })

      // 返回上一页
      setTimeout(() => {
        wx.navigateBack()
      }, 1500)

    } catch (err) {
      wx.hideLoading()
      console.error('保存失败详情：', err)
      wx.showToast({
        title: err.errMsg || '保存失败，请重试',
        icon: 'none',
        duration: 3000
      })
    }
  }
})