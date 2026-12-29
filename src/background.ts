chrome.runtime.onInstalled.addListener(({ reason }) => {
  // Open the app right after installing, so nobody has to look for its icon.
  if (reason === 'install') void chrome.tabs.create({ url: 'index.html' })
  void chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' })
})

chrome.tabs.onRemoved.addListener(id => {
  void chrome.storage.session.remove('draft:' + id)
})
