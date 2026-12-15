import { defineStore } from 'pinia'
import { api, session } from '../services/secureApi.js'

export const useAuthStore = defineStore('auth', {
  state: () => ({ user: null, ready: false, notice: '', restoreError: '' }),
  getters: { authenticated: state => state.user !== null },
  actions: {
    reset(notice = '') {
      session.clear()
      this.user = null
      this.notice = notice
    },
    async restore() {
      this.ready = false
      this.restoreError = ''
      try {
        if (session.get()) this.user = await api('/auth/me')
      } catch (error) {
        if (error.status === 401) this.reset('Сесію завершено. Увійдіть знову.')
        else this.restoreError = error.message
      } finally {
        this.ready = true
      }
    },
    async authenticate(mode, email, password) {
      const { token, user } = await api('/auth/' + mode, 'POST', { email, password })
      session.set(token)
      this.user = user
      this.notice = ''
    },
    async logout() {
      try {
        await api('/auth/logout', 'POST')
      } catch (error) {
        if (error.status !== 401) throw error
        return
      }
      this.reset('Ви вийшли з акаунта.')
    },
  },
})
