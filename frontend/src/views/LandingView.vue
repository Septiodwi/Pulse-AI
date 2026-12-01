<script setup lang="ts">
import { ref } from 'vue'
import DashboardIcon from '../components/DashboardIcon.vue'

const info = ref<HTMLDialogElement>()
const topic = ref<'Produk' | 'Harga' | 'Kontak'>('Harga')

function showInfo(value: typeof topic.value) {
  topic.value = value
  info.value?.showModal()
}

const features = [
  { icon: 'box', title: 'Manajemen Konten', text: 'Rencanakan, buat, dan kelola konten lintas channel dalam satu tempat.' },
  { icon: 'bolt', title: 'Otomasi AI', text: 'Temukan ide, tulis caption, lalu buat gambar dan carousel berdasarkan Brand Profile.' },
  { icon: 'activity', title: 'Analitik Omnichannel', text: 'Pantau performa konten dan engagement di berbagai channel secara terpadu.' },
  { icon: 'people', title: 'Sinkronisasi Tim', text: 'Kelola akses tim, review draft, dan setujui konten sebelum publikasi.' },
] as const

const modules = [
  ['dashboard', 'Dashboard'],
  ['people', 'Manajemen User'],
  ['accounts', 'Social Media Account'],
  ['profile', 'Management Account'],
  ['box', 'Brand Profile'],
  ['idea', 'Content Idea Generator'],
  ['calendar', 'Content Plan'],
  ['sparkles', 'AI Content Intelligence'],
  ['settings', 'Synchronize'],
] as const

const metrics = [
  ['Total Konten', 7],
  ['Terbit', 3],
  ['Terjadwal', 2],
  ['Draft', 1],
  ['Ditolak', 1],
] as const

const benefits = [
  { icon: 'bolt', title: 'Ide Konten Lebih Cepat', text: 'Ubah tren jadi draft yang siap direview.' },
  { icon: 'people', title: 'Review Lebih Ringkas', text: 'Satukan draft dan persetujuan tim.' },
  { icon: 'calendar', title: 'Jadwal Lebih Teratur', text: 'Atur publikasi lintas channel dalam satu kalender.' },
] as const

const workflow = [
  { icon: 'target', title: 'Temukan sinyal', text: 'Pantau sumber sosial dan kata kunci untuk menemukan topik yang relevan dengan produk.' },
  { icon: 'idea', title: 'Siapkan konten', text: 'Buat draft caption dan visual berdasarkan profil brand, lalu ajukan untuk ditinjau.' },
  { icon: 'calendar', title: 'Jadwalkan publikasi', text: 'Setujui konten, jadwalkan publikasi dan pantau statusnya di Content Plan.' },
] as const
</script>

<template>
  <div class="landing">
    <div class="hero-surface">
      <header class="topbar wrap">
        <RouterLink class="wordmark" to="/" aria-label="Pulse"><span aria-hidden="true">pu<i></i>se</span></RouterLink>
        <nav aria-label="Navigasi utama">
          <button type="button" @click="showInfo('Produk')">Produk <span aria-hidden="true">⌄</span></button>
          <a href="#fitur">Fitur</a>
          <button type="button" @click="showInfo('Harga')">Harga</button>
          <button type="button" @click="showInfo('Kontak')">Kontak</button>
          <RouterLink class="button filled" to="/login">Login</RouterLink>
        </nav>
      </header>

      <section class="hero wrap" aria-labelledby="hero-title">
        <div class="hero-copy">
          <h1 id="hero-title">Kelola Bisnis <span>Lebih Mudah &amp; Cepat</span></h1>
          <p>Satu platform untuk mengelola konten, meninjau draft, dan menjadwalkan publikasi di berbagai channel.</p>
          <div class="hero-actions">
            <RouterLink class="button white" to="/login">Mulai Sekarang <span aria-hidden="true">→</span></RouterLink>
            <a class="button outline" href="#demo"><span aria-hidden="true">▶</span> Lihat Demo</a>
          </div>
        </div>

        <figure id="demo" class="preview" tabindex="-1">
          <div class="dashboard-mock">
            <aside class="mock-sidebar" aria-label="Modul dalam demo">
              <strong class="wordmark" aria-label="Pulse"><span aria-hidden="true">pu<i></i>se</span></strong>
              <ul>
                <li v-for="[icon, label] in modules" :key="label"><DashboardIcon :name="icon" />{{ label }}</li>
              </ul>
            </aside>
            <div class="mock-content">
              <div class="mock-heading">
                <div><h2>Dashboard</h2><p>Pantau konten, jadwal publikasi, dan aktivitas agent.</p></div>
                <span class="mock-date">Contoh data</span>
              </div>
              <dl class="metrics">
                <div v-for="[label, count] in metrics" :key="label"><dt>{{ label }}</dt><dd>{{ count }}</dd></div>
              </dl>
              <div class="mock-grid">
                <section class="mock-card">
                  <h3><DashboardIcon name="activity" /> Aktivitas Konten</h3>
                  <p>Konten dibuat per hari · WIB</p>
                  <ul class="bars" aria-label="Aktivitas konten dalam tujuh hari">
                    <li v-for="(count, index) in [2, 5, 4, 5, 4, 5, 4]" :key="index">
                      <span class="bar" :style="{ height: (count * 18) + '%' }" :title="count + ' konten'"></span>
                      <small>{{ 18 + index }}</small>
                    </li>
                  </ul>
                </section>
                <section class="mock-card">
                  <h3><DashboardIcon name="channels" /> Ringkasan Omnichannel</h3>
                  <p>Konten yang sudah dipublikasikan</p>
                  <div class="donut"><span><strong>3</strong> Konten</span></div>
                  <div class="legend">● Instagram &nbsp; <span>● TikTok</span></div>
                </section>
                <section class="mock-card calendar-preview">
                  <h3><DashboardIcon name="calendar" /> Kalender Publikasi</h3>
                  <p>November 2026</p>
                  <div class="days">
                    <b v-for="day in ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']" :key="day">{{ day }}</b>
                    <span v-for="day in 30" :key="day" :class="{ scheduled: day === 18 || day === 25 }">{{ day }}</span>
                  </div>
                </section>
                <section class="mock-card agent-preview">
                  <h3><DashboardIcon name="agent" /> Status AI Agent</h3>
                  <p>Contoh pemantauan sosial</p>
                  <strong>Agent Konten</strong>
                  <progress value="75" max="100" aria-label="Progres contoh agent">75%</progress>
                  <p><span class="agent-dot"></span> Sedang memproses sinyal</p>
                </section>
              </div>
            </div>
          </div>
          <figcaption>Pratinjau dashboard · data ilustrasi</figcaption>
          <div class="floating floating-ai"><DashboardIcon name="bolt" /><div><strong>AI-Powered</strong><small>Buat konten lebih cepat</small></div></div>
          <div class="floating floating-data"><DashboardIcon name="latest" /><div><strong>Data Terpusat</strong><small>Konten dan jadwal terhubung</small></div></div>
          <div class="floating floating-access"><DashboardIcon name="shield" /><div><strong>Akses Tim</strong><small>Atur izin tiap anggota</small></div></div>
        </figure>
      </section>
    </div>

    <main>
      <section id="fitur" class="features wrap" aria-labelledby="feature-title">
        <span class="pill">Fitur Unggulan Pulse</span>
        <h2 id="feature-title">Semua yang Dibutuhkan untuk<br /> Mengembangkan Bisnis Anda</h2>
        <div class="feature-grid">
          <article v-for="item in features" :key="item.title">
            <DashboardIcon :name="item.icon" />
            <h3>{{ item.title }}</h3>
            <p>{{ item.text }}</p>
          </article>
        </div>
      </section>

      <ul class="benefits wrap" aria-label="Manfaat Pulse">
        <li v-for="item in benefits" :key="item.title">
          <DashboardIcon :name="item.icon" />
          <span><strong>{{ item.title }}</strong><small>{{ item.text }}</small></span>
        </li>
      </ul>

      <section id="alur" class="workflow wrap" aria-labelledby="workflow-title">
        <h2 id="workflow-title">Dari Sinyal Sosial ke Publikasi</h2>
        <div class="workflow-grid">
          <article v-for="item in workflow" :key="item.title">
            <DashboardIcon :name="item.icon" />
            <h3>{{ item.title }}</h3>
            <p>{{ item.text }}</p>
          </article>
        </div>
      </section>

      <section class="closing wrap" aria-labelledby="closing-title">
        <div>
          <h2 id="closing-title">Siap Mengelola Bisnis dengan Lebih Cerdas?</h2>
          <p>Kelola ide, konten, dan publikasi bersama tim dalam satu workspace.</p>
        </div>
        <RouterLink class="button white" to="/login">Login <span aria-hidden="true">→</span></RouterLink>
      </section>
    </main>

    <footer class="footer wrap">
      <div><RouterLink class="wordmark" to="/" aria-label="Pulse"><span aria-hidden="true">pu<i></i>se</span></RouterLink><p>Platform untuk mengelola konten dan publikasi media sosial bersama tim.</p></div>
      <div><strong>Produk</strong><a href="#fitur">Fitur Pulse</a><a href="#demo">Demo Dashboard</a></div>
      <div><strong>Workspace</strong><RouterLink to="/login">Masuk</RouterLink><a href="#alur">Cara Kerja</a></div>
      <div><strong>Dukungan</strong><button type="button" @click="showInfo('Kontak')">Hubungi Admin</button><RouterLink to="/forgot-password">Lupa Password</RouterLink></div>
    </footer>

    <dialog ref="info" aria-labelledby="info-title">
      <div class="coming-soon-icon"><DashboardIcon name="sparkles" /></div>
      <h2 id="info-title">Coming Soon</h2>
      <p>Halaman {{ topic }} akan segera hadir.</p>
      <form method="dialog"><button class="button filled" type="submit" autofocus>Tutup</button></form>
    </dialog>
  </div>
</template>

<style scoped>
.landing {
  --ink: #10394e;
  --teal: #00bfcc;
  --deep: #007789;
  --line: #d7eef1;
  overflow: clip;
  color: var(--ink);
  background: radial-gradient(ellipse at 100% 59%, #e3f9fa, transparent 26%),
    radial-gradient(ellipse at 0% 75%, #d8f8f8, transparent 26%), #f7fbfc;
}
.wrap { width: min(1120px, calc(100% - 88px)); margin-inline: auto; }
.landing a { color: inherit; text-decoration: none; }
.landing a:hover, .landing nav button:hover, .landing footer button:hover { text-decoration: underline; }
.hero-surface {
  position: relative;
  isolation: isolate;
  padding: 7px 0 32px;
  background:
    radial-gradient(ellipse at 10% 4%, #b1f8fa, transparent 43%),
    radial-gradient(ellipse at 90% 6%, #abf8f8, transparent 40%),
    linear-gradient(175deg, #6cdee3 0%, #19bac7 42%, #84e9ed 81%, #f7fbfc 100%);
}
.hero-surface::before, .hero-surface::after {
  position: absolute;
  z-index: -1;
  content: '';
  width: 84%;
  height: 42%;
  border-radius: 50%;
  transform: rotate(-31deg);
  pointer-events: none;
}
.hero-surface::before { background: #009fac37; top: 16%; right: -37%; }
.hero-surface::after { background: #dbffff40; top: 35%; left: -35%; }
.topbar {
  width: min(1100px, calc(100% - 120px));
  min-height: 57px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 8px 16px 8px 29px;
  border: 1px solid #fff;
  border-radius: 22px;
  background: #f7ffffe8;
  box-shadow: 0 10px 30px #047b8520, inset 0 1px 0 #fff;
}
.wordmark { display: inline-block; color: var(--teal) !important; font-size: 2.25rem; font-weight: 850; line-height: 1; letter-spacing: -.065em; }
.wordmark span { display: flex; align-items: baseline; }
.wordmark i {
  display: inline-block;
  width: .48em;
  height: .98em;
  margin-inline: .015em .02em;
  align-self: center;
  background: currentColor;
  clip-path: polygon(0 54%, 21% 40%, 39% 5%, 58% 0, 72% 43%, 100% 51%, 75% 64%, 60% 100%, 42% 99%, 31% 64%);
}
.topbar nav { display: flex; align-items: center; flex-wrap: wrap; gap: clamp(12px, 3vw, 34px); font-size: .82rem; font-weight: 650; }
nav button, footer button { border: 0; padding: 0; background: transparent; color: inherit; cursor: pointer; text-align: left; }
.landing .button { display: inline-flex; min-height: 38px; align-items: center; justify-content: center; gap: 10px; padding: 8px 19px; border: 0; border-radius: 16px; font-size: .83rem; font-weight: 750; cursor: pointer; }
.landing .filled { color: #fff; background: linear-gradient(135deg, #009eaa, #007c8b); }
.landing .white { color: var(--deep); background: #f7fdff; box-shadow: 0 7px 14px #09798525; }
.landing .outline { color: #07374a; background: #d9ffff75; border: 2px solid #f0ffff; }
.hero { position: relative; padding-top: clamp(32px, 4.8vw, 66px); }
.hero::before {
  position: absolute;
  z-index: -1;
  top: 24px;
  right: 5%;
  width: min(28vw, 270px);
  height: 180px;
  content: '';
  background: radial-gradient(circle, #f1ffffb0 1px, transparent 1.6px) 0 0 / 12px 12px;
  mask-image: linear-gradient(145deg, transparent 12%, black 48%, transparent 88%);
  pointer-events: none;
}
.hero-copy { margin-inline: 4%; max-width: 560px; }
.hero h1 {
  max-width: 16ch;
  margin-bottom: 16px;
  color: #07364a;
  font-size: clamp(2.5rem, 4.7vw, 4.9rem);
  line-height: 1.02;
  letter-spacing: -.055em;
  text-wrap: balance;
}
.hero h1 span { color: #005666; }
.hero-copy p { max-width: 45ch; margin-bottom: 22px; color: #163f52; font-size: clamp(1rem, 1.7vw, 1.2rem); font-weight: 500; line-height: 1.55; }
.hero-actions { display: flex; flex-wrap: wrap; gap: 10px; }
.hero-actions .button { min-height: 44px; }
.hero-actions .white { color: #fff; background: #006c7c; box-shadow: 0 8px 18px #005a6540; }
.preview { position: relative; margin: 24px 0 0; padding-inline: 9%; scroll-margin-top: 18px; }
.dashboard-mock {
  display: grid;
  grid-template-columns: 17% minmax(0, 1fr);
  padding: 12px 14px 12px 10px;
  border: 3px solid #d5fcfd;
  border-radius: 23px;
  background: linear-gradient(135deg, #fff, #ddf8fb);
  box-shadow: 0 18px 38px #007f8950, 0 44px 90px -54px #00616c;
  transform: perspective(1400px) rotateY(-5deg) rotateX(3deg) rotateZ(-1deg);
  color: #112d43;
  font-size: clamp(.51rem, 1.02vw, .77rem);
}
.mock-sidebar { padding: 2px 10px 0 0; }
.mock-sidebar .wordmark { margin: 0 0 12px 9px; font-size: clamp(1rem, 2.3vw, 2rem); }
.mock-sidebar ul, .bars { list-style: none; margin: 0; padding: 0; }
.mock-sidebar li { display: flex; align-items: center; gap: 6px; padding: 7px 4px; line-height: 1.15; }
.mock-sidebar li:first-child { border-radius: 7px; background: #d2f8fa; color: #007384; font-weight: 750; }
.dashboard-mock svg { flex-shrink: 0; width: 1.35em; height: 1.35em; color: #00a4b3; }
.mock-content { min-width: 0; border-radius: 13px; padding: 10px; background: #eaf8fa; }
.mock-heading { display: flex; align-items: start; justify-content: space-between; gap: 8px; margin-bottom: 8px; }
.mock-heading h2 { margin: 0; font-size: 1.55em; }
.mock-heading p, .mock-card p { margin: 3px 0 0; }
.mock-date { flex-shrink: 0; padding: 5px 8px; border-radius: 6px; background: #fff; }
.metrics { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; margin: 0 0 8px; }
.metrics div, .mock-card { min-width: 0; border: 1px solid #d5edf3; border-radius: 10px; background: #f9fdfe; box-shadow: 0 3px 7px #0b687511; }
.metrics div { padding: 7px 6px; background: linear-gradient(155deg, #fff 57%, #e0f9fa 58% 77%, #fff 78%); }
.metrics div:first-child { background: linear-gradient(150deg, #79e7e8, #00a8b7); }
.metrics dt { line-height: 1.1; overflow-wrap: anywhere; }
.metrics dd { margin: 5px 0 0; font-size: 1.8em; font-weight: 850; }
.mock-grid { display: grid; grid-template-columns: 1.2fr 1fr; gap: 7px; }
.mock-card { padding: 9px; }
.mock-card h3 { display: flex; align-items: center; gap: 4px; margin: 0; font-size: 1.08em; }
.bars { display: flex; justify-content: space-evenly; height: clamp(52px, 11vw, 140px); padding-top: 10px; margin-top: 8px; background: repeating-linear-gradient(to top, transparent 0 22%, #e0eef2 23% 24%); }
.bars li { display: flex; width: 8%; flex-direction: column; justify-content: end; align-items: center; gap: 3px; }
.bar { width: 100%; border-radius: 4px 4px 2px 2px; background: linear-gradient(145deg, #62dee0, #00a9ba 70%); }
.donut { display: grid; place-items: center; width: clamp(40px, 9vw, 108px); aspect-ratio: 1; margin: 8px auto 4px; border-radius: 50%; background: conic-gradient(#79edf0 0 33%, #00b9c7 33%); }
.donut span { display: grid; place-content: center; text-align: center; width: 66%; aspect-ratio: 1; border-radius: 50%; background: #f9fdfe; font-size: .8em; }
.donut strong { font-size: 2em; }
.legend { text-align: center; color: #007487; }
.legend span { color: #226879; }
.days { display: grid; grid-template-columns: repeat(7, 1fr); margin-top: 4px; text-align: center; }
.days > * { padding: 2px 0; }
.scheduled { border-radius: 20px; background: #a0f0f2; font-weight: 800; }
.agent-preview strong { display: block; margin: 10px 0 4px; font-size: 1.3em; }
.agent-preview progress { width: 100%; height: 8px; accent-color: var(--teal); }
.agent-dot { display: inline-block; width: 6px; height: 6px; border-radius: 50%; background: #00a6ac; }
.preview figcaption { margin-top: 13px; text-align: center; font-size: .75rem; font-weight: 650; }
.floating { position: absolute; display: flex; align-items: center; gap: 10px; width: max-content; max-width: 30%; padding: 13px 16px; border: 1.5px solid #fffdfd; border-radius: 17px; color: #07374a; background: linear-gradient(145deg, #edffffec, #85e6ecf2); box-shadow: 0 10px 24px #00717a40, inset 0 1px 5px #ffffffb5; font-size: clamp(.65rem, 1.45vw, 1rem); }
.floating svg { width: 2.15em; height: 2.15em; padding: .45em; flex-shrink: 0; border-radius: 50%; color: #008596; background: #f6ffff; }
.floating small { display: block; margin-top: 3px; }
.floating-ai { top: -9%; right: 5%; }
.floating-data { bottom: 19%; left: 1%; }
.floating-access { bottom: 15%; right: 0; }
.features, .workflow { text-align: center; }
.features { margin-top: 2px; }
.features h2, .workflow h2 { margin: 6px 0 15px; font-size: clamp(1.55rem, 3vw, 2.55rem); line-height: 1.08; }
.pill { display: inline-block; padding: 5px 16px; border-radius: 20px; background: #d1f9fb; color: #007487; font-size: .76rem; font-weight: 750; }
.feature-grid, .workflow-grid { display: grid; gap: 12px; }
.feature-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.workflow-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.feature-grid article, .workflow-grid article, .benefits { border: 1px solid var(--line); background: linear-gradient(140deg, #fff, #f3fafb); box-shadow: 0 8px 15px #147b8710; }
.feature-grid article, .workflow-grid article { padding: clamp(13px, 2vw, 24px); border-radius: 19px; text-align: left; }
.feature-grid svg, .workflow-grid svg { width: 39px; height: 39px; padding: 8px; border-radius: 12px; color: #008a98; background: #d2f9fb; }
.feature-grid h3, .workflow-grid h3 { margin: 10px 0 5px; font-size: 1rem; }
.feature-grid p, .workflow-grid p { margin: 0; color: #34576a; font-size: .86rem; line-height: 1.48; }
.benefits { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin-block: 22px 18px; padding: 14px 0; border-radius: 25px; list-style: none; }
.benefits li { display: flex; align-items: center; justify-content: center; gap: 12px; padding: 4px 8px; }
.benefits li + li { border-left: 1px solid var(--line); }
.benefits svg { width: 29px; height: 29px; flex-shrink: 0; color: #009aa8; }
.benefits strong, .benefits small { display: block; }
.benefits strong { color: var(--deep); font-size: clamp(.9rem, 1.8vw, 1.25rem); }
.workflow {
  margin-block: 36px;
  padding: clamp(18px, 3vw, 34px);
  border: 1px solid #c9e9ed;
  border-radius: 26px;
  background: radial-gradient(ellipse at 100% 0%, #c9f1f2, transparent 72%), #eaf8f9;
}
.workflow h2 { margin: 0 0 20px; }
.workflow-grid article { background: #fbffffdc; }
.workflow h2 { font-size: clamp(1.35rem, 2.4vw, 2rem); }
.closing { display: flex; align-items: center; justify-content: space-between; gap: 14px; margin-block: 30px 14px; padding: 23px clamp(18px, 5vw, 52px); border-radius: 25px;
  color: #fff;
  background: radial-gradient(ellipse at 92% 0%, #12a1af, transparent 55%), linear-gradient(115deg, #00677a, #008999);
  box-shadow: 0 13px 26px #147b8729; }
.closing h2 { margin: 0 0 6px; font-size: clamp(1.35rem, 2.55vw, 2.15rem); }
.closing p { margin: 0; }
.closing .button { flex-shrink: 0; }
.footer { display: grid; grid-template-columns: 1.5fr 1fr 1fr 1fr; gap: 16px; padding-block: 12px 24px; border-top: 1px solid var(--line); font-size: .8rem; }
.footer div { display: grid; gap: 5px; align-content: start; }
.footer p { max-width: 30ch; margin: 0; }
.footer .wordmark { width: fit-content; font-size: 1.8rem; }
dialog {
  width: min(calc(100% - 32px), 390px);
  padding: 30px;
  border: 1px solid var(--line);
  border-radius: 24px;
  color: inherit;
  text-align: center;
  background: radial-gradient(ellipse at 50% 0%, #d2f9fb, transparent 68%), white;
  box-shadow: 0 24px 70px #103c5040;
}
dialog h2 { margin: 14px 0 8px; }
.coming-soon-icon { display: grid; width: 64px; aspect-ratio: 1; place-items: center; margin-inline: auto; border-radius: 20px; color: var(--deep); background: #c0f3f6; }
.coming-soon-icon svg { width: 32px; height: 32px; }
dialog::backdrop { background: #103c5099; }
dialog button { justify-self: center; }

@media (prefers-reduced-motion: no-preference) {
  .topbar, .hero-copy, .preview, .floating, .feature-grid article, .workflow-grid article, .benefits, .closing {
    animation: landing-reveal .55s cubic-bezier(.2, .65, .3, 1) both;
  }
  .hero-copy { animation-delay: .07s; }
  .preview, .feature-grid article:nth-child(2), .workflow-grid article:nth-child(2) { animation-delay: .14s; }
  .floating, .feature-grid article:nth-child(3), .workflow-grid article:nth-child(3) { animation-delay: .21s; }
  .feature-grid article:nth-child(4) { animation-delay: .28s; }
  .bar { transform-origin: bottom; animation: landing-bar .65s .2s ease-out both; }
  .landing .button, .feature-grid article, .workflow-grid article { transition: translate .2s ease, box-shadow .2s ease; }
  .landing .button:hover, .landing .button:focus-visible, .feature-grid article:hover, .workflow-grid article:hover {
    translate: 0 -3px;
    box-shadow: 0 10px 20px #00778925;
  }
  dialog[open] { animation: coming-soon .36s cubic-bezier(.2, .8, .3, 1.15) both; }
  dialog[open]::backdrop { animation: coming-soon-backdrop .25s ease both; }
  dialog[open] .coming-soon-icon { animation: coming-soon-icon .65s ease both; }
}
@keyframes landing-reveal {
  from { opacity: 0; transform: translateY(14px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes landing-bar { from { scale: 1 0; } }
@keyframes coming-soon {
  from { opacity: 0; transform: translateY(16px) scale(.94); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes coming-soon-backdrop { from { opacity: 0; } }
@keyframes coming-soon-icon {
  from { scale: .7; rotate: -15deg; }
  65% { scale: 1.1; rotate: 5deg; }
  to { scale: 1; rotate: 0deg; }
}
@media (min-width: 1100px) {
  .hero-surface { padding-bottom: 65px; }
  .hero {
    display: grid;
    grid-template-columns: minmax(0, .86fr) minmax(0, 1.14fr);
    align-items: center;
    gap: clamp(24px, 4vw, 64px);
    min-height: 610px;
    padding-block: 68px 74px;
  }
  .hero::before { top: 7%; right: 0; }
  .hero-copy { margin: 0; }
  .hero h1 { max-width: none; font-size: clamp(3rem, 4.3vw, 4.25rem); }
  .hero h1 span { display: block; text-wrap: balance; }
  .preview { margin: 0; padding: 0; }
  .dashboard-mock { font-size: clamp(.59rem, .83vw, .73rem); }
  .bars { height: clamp(65px, 7vw, 108px); }
  .donut { width: clamp(48px, 6vw, 84px); }
  .floating { max-width: 38%; font-size: .78rem; padding: 9px 11px; }
  .floating-ai { top: -7%; right: -2%; }
  .floating-data { bottom: 14%; left: -4%; }
  .floating-access { bottom: 10%; right: -3%; }
}
@media (max-width: 680px) {
  .wrap, .topbar { width: calc(100% - 32px); }
  .topbar { padding: 9px 12px; flex-wrap: wrap; gap: 8px; }
  .topbar nav { width: 100%; justify-content: space-between; gap: 8px; }
  .topbar .button { padding-inline: 10px; }
  .hero::before { display: none; }
  .hero-copy { margin-inline: 0; }
  .hero h1 { font-size: clamp(2rem, 8.7vw, 3.2rem); }
  .preview { padding: 0; }
  .dashboard-mock { transform: none; grid-template-columns: 1fr; padding: 5px; border-radius: 16px; }
  .mock-sidebar, .floating { display: none; }
  .mock-content { padding: 6px; }
  .mock-card { padding: 6px; }
  .feature-grid, .footer { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .workflow-grid { grid-template-columns: 1fr; }
  .benefits { grid-template-columns: 1fr; padding: 4px 14px; }
  .benefits li { justify-content: flex-start; padding-block: 10px; }
  .benefits li + li { border-left: 0; border-top: 1px solid var(--line); }
  .closing { align-items: start; flex-direction: column; }
}
</style>
