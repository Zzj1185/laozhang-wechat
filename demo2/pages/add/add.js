// pages/add/add.js
const db = wx.cloud.database()
const purchaseCollection = db.collection('purchases')

Page({
  data: {
    currentDate: '',
    selectedDate: '',
    mediaList: [] // 统一存储图片和视频，包含type和path信息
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
          // 确定文件类型和扩展名
          const fileType = media.fileType || (media.tempFilePath.includes('video') ? 'video' : 'image')
          const extName = media.tempFilePath.split('.').pop().toLowerCase()
          const timestamp = Date.now()
          const cloudPath = `${fileType}s/${timestamp}-${index}.${extName}`

          // 直接上传文件，不需要读取文件内容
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
            }).catch(err => {
              console.error(`上传第${index+1}个${fileType}失败:`, err)
              throw err // 继续抛出错误，确保Promise.all能捕获
            })
          )
        } catch (err) {
          console.error(`处理第${index+1}个媒体文件时出错:`, err)
          reject(err)
        }
      })

      // 等待所有上传完成
      if (uploadPromises.length === 0) {
        resolve({ images: [], videos: [] })
        return
      }

      // 分类处理上传结果
      Promise.all(uploadPromises)
        .then(results => {
          const images = results
            .filter(item => item.type === 'image')
            .map(item => item.fileID)

          const videos = results
            .filter(item => item.type === 'video')
            .map(item => item.fileID)

          resolve({
            images,
            videos
          })
        })
        .catch(err => reject(err))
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
      console.log(images, videos, "images, videos");
      
      // 保存数据到数据库
      await purchaseCollection.add({
        data: {
          userName: formData.userName,
          product: formData.product,
          price: Number(formData.price),
          date: formData.date,
          contact: formData.contact || '',
          address: formData.address || '',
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