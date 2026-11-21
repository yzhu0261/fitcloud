<script setup>
import { RouterLink } from 'vue-router'
import BrandMark from './BrandMark.vue'

defineProps({
  eyebrow: { type: String, required: true },
  title: { type: String, required: true },
  description: { type: String, required: true },
})
</script>

<template>
  <main class="legal-page">
    <header class="legal-header">
      <RouterLink to="/" class="legal-brand" aria-label="RepVelta home">
        <BrandMark />
        <span>RepVelta</span>
      </RouterLink>
      <nav aria-label="Legal pages">
        <RouterLink to="/privacy">Privacy</RouterLink>
        <RouterLink to="/terms">Terms</RouterLink>
        <RouterLink to="/login" class="sign-in-link">Sign in</RouterLink>
      </nav>
    </header>

    <article class="legal-document">
      <header class="document-heading">
        <p>{{ eyebrow }}</p>
        <h1>{{ title }}</h1>
        <span>{{ description }}</span>
        <small>Last updated 21 November 2026</small>
      </header>

      <div class="document-content">
        <slot />
      </div>
    </article>

    <footer>
      <span>© 2026 RepVelta</span>
      <span>Train · Track · Improve</span>
    </footer>
  </main>
</template>

<style scoped>
* { box-sizing: border-box; }
.legal-page { min-height: 100vh; padding: 28px 40px 44px; background: #f1f5f1; color: #172033; font-family: Inter, Arial, Helvetica, sans-serif; }
.legal-header { width: min(1120px, 100%); margin: 0 auto 28px; display: flex; align-items: center; justify-content: space-between; gap: 20px; }
.legal-brand { display: inline-flex; align-items: center; gap: 11px; color: #173f34; font-size: 1.35rem; font-weight: 850; text-decoration: none; }
.legal-header nav { display: flex; align-items: center; gap: 8px; }
.legal-header nav a { padding: 9px 12px; border-radius: 10px; color: #52615d; font-size: .92rem; font-weight: 750; text-decoration: none; }
.legal-header nav a:hover, .legal-header nav a.router-link-exact-active { background: #e4eddf; color: #173f34; }
.legal-header .sign-in-link { border: 1px solid #cfdad2; background: #fff; }
.legal-document { width: min(960px, 100%); margin: 0 auto; overflow: hidden; border: 1px solid #dce5df; border-radius: 26px; background: #fffefd; box-shadow: 0 22px 60px rgba(27, 62, 51, .08); }
.document-heading { padding: 48px 56px 40px; background: linear-gradient(135deg, #214d42, #356d5c); color: #fff; }
.document-heading p { margin: 0 0 12px; color: #cbed63; font-size: .82rem; font-weight: 850; letter-spacing: .13em; }
.document-heading h1 { margin: 0; font-size: clamp(2.35rem, 5vw, 3.6rem); letter-spacing: -.045em; }
.document-heading span { display: block; max-width: 690px; margin-top: 14px; color: #e2ece7; font-size: 1.08rem; line-height: 1.65; }
.document-heading small { display: block; margin-top: 22px; color: #cbdcd4; font-size: .82rem; }
.document-content { padding: 44px 56px 52px; }
.document-content :deep(section + section) { margin-top: 34px; padding-top: 30px; border-top: 1px solid #e4e9e5; }
.document-content :deep(h2) { margin: 0 0 12px; color: #1c4539; font-size: 1.35rem; }
.document-content :deep(h3) { margin: 22px 0 8px; color: #294f43; font-size: 1.05rem; }
.document-content :deep(p), .document-content :deep(li) { color: #55645f; font-size: 1rem; line-height: 1.75; }
.document-content :deep(p) { margin: 0; }
.document-content :deep(ul) { margin: 12px 0 0; padding-left: 22px; }
.document-content :deep(li + li) { margin-top: 7px; }
.document-content :deep(strong) { color: #263d36; }
.document-content :deep(.notice) { padding: 18px 20px; border: 1px solid #d6e1a9; border-radius: 14px; background: #f5f9df; color: #425328; }
.legal-page > footer { width: min(960px, 100%); margin: 22px auto 0; display: flex; justify-content: space-between; gap: 18px; color: #738079; font-size: .8rem; }
@media (max-width: 680px) {
  .legal-page { padding: 18px 14px 32px; }
  .legal-header { align-items: flex-start; flex-direction: column; }
  .legal-header nav { width: 100%; flex-wrap: wrap; }
  .document-heading, .document-content { padding: 32px 24px; }
  .legal-page > footer { align-items: flex-start; flex-direction: column; }
}
</style>
