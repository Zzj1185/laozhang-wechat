Page({
  data: {
    userInfo: null,
    hasUserInfo: false,
    canIUse: wx.canIUse('button.open-type.getUserInfo'),
    wordBooks: [],
    selectedBook: null,
    studyStats: {
      studyDays: 0,
      totalWords: 0,
      masteredWords: 0
    }
  },

  onLoad() {
    // 获取用户信息
    const app = getApp()
    if (app.globalData.userInfo) {
      this.setData({
        userInfo: app.globalData.userInfo,
        hasUserInfo: true
      })
    } else if (this.data.canIUse) {
      // 由于 getUserInfo 是网络请求，可能会在 Page.onLoad 之后才返回
      app.userInfoReadyCallback = res => {
        this.setData({
          userInfo: res.userInfo,
          hasUserInfo: true
        })
      }
    }

    // 获取用户openid
    this.getOpenid()
    
    // 获取单词书列表
    this.getWordBooks()
  },

  onShow() {
    // 获取学习统计
    if (this.data.userInfo) {
      this.getStudyStats()
    }
  },

  // 获取用户openid
  getOpenid() {
    const app = getApp()
    wx.cloud.callFunction({
      name: 'getOpenid',
      success: res => {
        app.globalData.openid = res.result.openid
      }
    })
  },

  // 获取用户信息
  getUserInfo(e) {
    const app = getApp()
    app.globalData.userInfo = e.detail.userInfo
    this.setData({
      userInfo: e.detail.userInfo,
      hasUserInfo: true
    })
    app.saveUserInfo(e.detail.userInfo)
    this.getStudyStats()
  },

  // 获取单词书列表
  getWordBooks() {
    const db = wx.cloud.database()
    db.collection('wordBooks').get({
      success: res => {
        this.setData({
          wordBooks: res.data
        })
      }
    })
  },

  // 选择单词书
  selectBook(e) {
    const bookId = e.currentTarget.dataset.id
    const selectedBook = this.data.wordBooks.find(book => book._id === bookId)
    
    this.setData({
      selectedBook: selectedBook
    })
    
    // 保存选择的单词书到本地存储
    wx.setStorageSync('selectedBook', selectedBook)
  },

  // 前往学习页面
  goToLearn() {
    wx.navigateTo({
      url: '/pages/learn/learn'
    })
  },

  // 获取学习统计
  getStudyStats() {
    const app = getApp()
    const db = wx.cloud.database()
    
    db.collection('users').where({
      openid: app.globalData.openid
    }).get({
      success: res => {
        if (res.data.length > 0) {
          this.setData({
            studyStats: {
              studyDays: res.data[0].studyDays || 0,
              totalWords: res.data[0].totalWords || 0,
              masteredWords: res.data[0].masteredWords || 0
            }
          })
        }
      }
    })
  }
})
