//logs.js
const util = require('../../utils/util.js')

Page({
  data: {
    logs: []
  },
  onLoad: function() {
    this.setData({
      logs: (wx.getStorageSync('logs') || []).map(log => {
        return {
          date: util.formatTime(new Date(log)),
          timeStamp: log
        }
      })
    })
  },
  // 生命周期函数--监听页面显示
  onShow: function() {
    // 页面显示时重新加载日志数据
    this.onLoad()
  },
  // 返回首页
  goBack: function() {
    wx.navigateBack()
  }
})