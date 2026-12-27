chrome.runtime.onInstalled.addListener(() => {
  void chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' })
})

chrome.tabs.onRemoved.addListener(id => {
  void chrome.storage.session.remove('draft:' + id)
})
