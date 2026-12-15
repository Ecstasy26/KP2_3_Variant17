<script setup>
import { ref } from 'vue'
import { useAuthStore } from '../stores/auth.js'

const auth = useAuthStore()
const mode = ref('login')
const email = ref('')
const password = ref('')
const error = ref('')
const busy = ref(false)

function choose(value) {
  mode.value = value
  password.value = ''
  error.value = ''
}

async function submit() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    await auth.authenticate(mode.value, email.value, password.value)
  } catch (e) {
    error.value = e.message
  } finally {
    password.value = ''
    busy.value = false
  }
}
</script>

<template>
  <section class="auth-entry">
    <div class="auth-entry-intro">
      <span class="auth-overline">TaskFlow</span>
      <h1>Твої завдання.<br>Твій робочий простір.</h1>
      <p>Створюй проєкти й керуй завданнями у своєму акаунті.</p>
    </div>
    <div class="auth-panel">
      <div class="auth-switch" role="group" aria-label="Дія з акаунтом">
        <button type="button" :aria-pressed="mode === 'login'" :disabled="busy" @click="choose('login')">Вхід</button>
        <button type="button" :aria-pressed="mode === 'register'" :disabled="busy" @click="choose('register')">Реєстрація</button>
      </div>
      <h2>{{ mode === 'login' ? 'Увійти в TaskFlow' : 'Зареєструватися в TaskFlow' }}</h2>
      <p v-if="auth.notice" role="status" class="auth-info">{{ auth.notice }}</p>
      <form class="auth-form" @submit.prevent="submit">
        <label>Email
          <input v-model="email" name="email" type="email" maxlength="254" autocomplete="username"
            placeholder="name@example.test" required :disabled="busy">
        </label>
        <label>Пароль
          <input v-model="password" name="password" type="password" minlength="12" maxlength="128"
            :autocomplete="mode === 'login' ? 'current-password' : 'new-password'"
            placeholder="Від 12 символів" required :disabled="busy">
        </label>
        <p v-if="error" role="alert" class="auth-alert">{{ error }}</p>
        <button class="auth-primary" type="submit" :disabled="busy">
          {{ busy ? 'Зачекайте…' : mode === 'login' ? 'Увійти' : 'Створити акаунт' }}
        </button>
      </form>
      <p class="auth-footnote">Для практичної роботи використовуйте тестову адресу й тестовий пароль.</p>
    </div>
  </section>
</template>
