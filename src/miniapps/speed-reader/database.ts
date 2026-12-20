/** The database name and schema are shared with the original Speed Reader. */
export const READER_DATABASE = 'EnglishLabSpeedReader'
export const READER_DATABASE_VERSION = 2

export function openReaderDatabase(create = true): Promise<IDBDatabase | null> {
  return new Promise((resolve, reject) => {
    let missing = false
    let abandoned = false
    const request = indexedDB.open(READER_DATABASE, READER_DATABASE_VERSION)
    request.onupgradeneeded = (event) => {
      if (!create && event.oldVersion === 0) {
        missing = true
        request.transaction?.abort()
        return
      }
      const db = request.result
      const tx = request.transaction!
      if (!db.objectStoreNames.contains('readings')) db.createObjectStore('readings', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('audio')) db.createObjectStore('audio', { keyPath: 'id' })
      if (event.oldVersion > 0 && event.oldVersion < 2) {
        const cursor = tx.objectStore('readings').openCursor()
        cursor.onsuccess = () => {
          const item = cursor.result
          if (!item) return
          const record = item.value
          if (record.audioBlob) {
            tx.objectStore('audio').put({ id: record.id, blob: record.audioBlob })
            record.hasAudio = true
            delete record.audioBlob
            item.update(record)
          }
          item.continue()
        }
      }
    }
    request.onsuccess = () => { if (abandoned) request.result.close(); else resolve(request.result) }
    request.onerror = () => missing ? resolve(null) : reject(request.error)
    request.onblocked = () => { abandoned = true; reject(new Error('Cierra Speed Reader antes de gestionar el respaldo.')) }
  })
}
