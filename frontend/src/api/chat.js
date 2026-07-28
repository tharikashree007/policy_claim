import api from './client'

export const sendChat = (query, sessionId, language = 'en') =>
  api.post('/api/chat', { query, session_id: sessionId || null, language })

export const newSession = () =>
  api.post('/api/new-session')

export const getSession = (sessionId) =>
  api.get(`/api/session/${sessionId}`)

export const deleteSession = (sessionId) =>
  api.delete(`/api/session/${sessionId}`)

export const uploadPdf = (file, onProgress) => {
  const form = new FormData()
  form.append('file', file)
  return api.post('/api/upload', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (e) => {
      if (onProgress && e.total) {
        onProgress(Math.round((e.loaded * 100) / e.total))
      }
    },
  })
}

export const getConfig = () =>
  api.get('/api/config')

export const getHealth = () =>
  api.get('/health')
