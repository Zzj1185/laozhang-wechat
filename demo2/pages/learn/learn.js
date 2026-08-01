Page({
  data: {
    currentWordIndex: 0,
    currentWord: {},
    words: [],
    totalWords: 0,
    showDefinition: false,
    showExample: false,
    selectedBook: null
  },

  onLoad() {
    // 获取选择的单词书
    const selectedBook = wx.getStorageSync('selectedBook')
    if (!selectedBook) {
      wx.showToast({
        title: '请先选择单词书',
        icon: 'none'
      })
      setTimeout(() => {
        wx.navigateBack()
      }, 1500)
      return
    }
    
    this.setData({
      selectedBook: selectedBook
    })
    
    // 获取单词列表
    this.getWords(selectedBook._id)
  },

  // 获取单词列表
  getWords(bookId) {
    const db = wx.cloud.database()
    db.collection('words').where({
      bookId: bookId
    }).get({
      success: res => {
        // 随机打乱单词顺序
        const shuffledWords = this.shuffleArray(res.data)
        
        this.setData({
          words: shuffledWords,
          totalWords: shuffledWords.length,
          currentWord: shuffledWords[0] || {}
        })
      }
    })
  },

  // 打乱数组顺序
  shuffleArray(array) {
    const newArray = [...array]
    for (let i = newArray.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      [newArray[i], newArray[j]] = [newArray[j], newArray[i]]
    }
    return newArray
  },

  // 显示释义
  showDefinition() {
    this.setData({
      showDefinition: !this.data.showDefinition
    })
  },

  // 显示例句
  showExample() {
    this.setData({
      showExample: !this.data.showExample
    })
  },

  // 标记为不认识
  markAsNotMastered() {
    this.recordWordStatus(false)
    this.nextWord()
  },

  // 标记为认识
  markAsMastered() {
    this.recordWordStatus(true)
    this.nextWord()
  },

  // 记录单词学习状态
  recordWordStatus(isMastered) {
    const app = getApp()
    const db = wx.cloud.database()
    const currentWord = this.data.currentWord
    
    // 保存学习记录
    db.collection('learningRecords').add({
      data: {
        openid: app.globalData.openid,
        wordId: currentWord._id,
        bookId: this.data.selectedBook._id,
        isMastered: isMastered,
        studyDate: new Date(),
        needReview: !isMastered
      }
    })
    
    // 更新用户统计
    if (isMastered) {
      this.updateUserStats(true)
    } else {
      this.updateUserStats(false)
    }
  },

  // 更新用户统计
  updateUserStats(isMastered) {
    const app = getApp()
    const db = wx.cloud.database()
    
    db.collection('users').where({
      openid: app.globalData.openid
    }).get({
      success: res => {
        if (res.data.length > 0) {
          const user = res.data[0]
          const updates = {
            totalWords: db.command.inc(1)
          }
          
          // 如果掌握了这个单词，增加已掌握计数
          if (isMastered) {
            updates.masteredWords = db.command.inc(1)
          }
          
          // 更新学习天数（简单处理：每天至少学习一个单词就计为学习日）
          const lastStudyDate = user.lastStudyDate ? new Date(user.lastStudyDate) : null
          const today = new Date()
          
          if (!lastStudyDate || 
              lastStudyDate.getDate() !== today.getDate() ||
              lastStudyDate.getMonth() !== today.getMonth() ||
              lastStudyDate.getFullYear() !== today.getFullYear()) {
            updates.studyDays = db.command.inc(1)
            updates.lastStudyDate = today
          }
          
          db.collection('users').doc(user._id).update({
            data: updates
          })
        }
      }
    })
  },

  // 下一个单词
  nextWord() {
    const nextIndex = this.data.currentWordIndex + 1
    
    if (nextIndex < this.data.totalWords) {
      this.setData({
        currentWordIndex: nextIndex,
        currentWord: this.data.words[nextIndex],
        showDefinition: false,
        showExample: false
      })
    } else {
      // 学习完成
      wx.showModal({
        title: '学习完成',
        content: '恭喜你完成了今天的单词学习！',
        showCancel: false,
        confirmText: '返回首页',
        success: () => {
          wx.navigateBack({
            delta: 1
          })
        }
      })
    }
  }
})
