// pages/index/index.js
const db = wx.cloud.database()
const purchaseCollection = db.collection('purchases')

Page({
  data: {
    purchaseList: [],
    searchKeyword: ''
  },

  onLoad() {
    this.loadPurchaseList()
  },

  onShow() {
    // 每次页面显示时重新加载数据
    this.loadPurchaseList()
  },

  // 处理搜索输入
  onSearchInput(e) {
    const value = e.detail.value
    this.setData({
      searchKeyword: value
    })
    // 如果输入框清空，自动重新加载所有订单
    if (!value.trim()) {
      this.loadPurchaseList()
    }
  },

  // 执行搜索
  searchOrders() {
    this.loadPurchaseList()
  },

  // 清除搜索
  clearSearch() {
    this.setData({
      searchKeyword: ''
    })
    this.loadPurchaseList()
  },

  // 加载购买信息列表（支持搜索）
  loadPurchaseList() {
    wx.showLoading({
      title: '加载中...',
    })

    let query = purchaseCollection.orderBy('date', 'desc')
    
    // 如果有搜索关键词，则添加搜索条件
    const keyword = this.data.searchKeyword.trim()
    if (keyword) {
      query = query.where({
        $or: [
          { userName: db.RegExp({ regexp: keyword, options: 'i' }) },
          { contact: db.RegExp({ regexp: keyword, options: 'i' }) }
        ]
      })
    }

    query.get()
      .then(res => {
        wx.hideLoading()
        this.setData({
          purchaseList: res.data
        })
        
        // 如果是搜索结果为空，显示提示
        if (keyword && res.data.length === 0) {
          wx.showToast({
            title: '未找到匹配的订单',
            icon: 'none'
          })
        }
      })
      .catch(err => {
        wx.hideLoading()
        console.error('获取数据失败：', err)
        wx.showToast({
          title: '加载失败',
          icon: 'none'
        })
      })
  },

  // 跳转到添加页面
  goToAddPage() {
    wx.navigateTo({
      url: '/pages/add/add'
    })
  },

  // 跳转到详情页面
  goToDetailPage(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({
      url: `/pages/detail/detail?id=${id}`
    })
  }
})
