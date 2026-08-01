App({
  onLaunch() {
    // 初始化云开发环境
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力')
    } else {
      wx.cloud.init({
        traceUser: true,
      })
    }

    // 检查用户是否登录
    wx.getSetting({
      success: res => {
        if (res.authSetting['scope.userInfo']) {
          // 已经授权，可以直接调用 getUserInfo 获取头像昵称
          wx.getUserInfo({
            success: res => {
              this.globalData.userInfo = res.userInfo
              
              // 保存用户信息到云数据库
              this.saveUserInfo(res.userInfo)
            }
          })
        }
      }
    })
  },
  
  // 保存用户信息到云数据库
  saveUserInfo(userInfo) {
    const db = wx.cloud.database()
    db.collection('users').where({
      openid: this.globalData.openid
    }).get({
      success: res => {
        if (res.data.length === 0) {
          // 用户不存在，创建新用户
          db.collection('users').add({
            data: {
              ...userInfo,
              openid: this.globalData.openid,
              createTime: new Date(),
              studyDays: 0,
              totalWords: 0,
              masteredWords: 0
            }
          })
        } else {
          // 用户存在，更新信息
          db.collection('users').doc(res.data[0]._id).update({
            data: {
              ...userInfo
            }
          })
        }
      }
    })
  },

  globalData: {
    userInfo: null,
    openid: null
  }
})
