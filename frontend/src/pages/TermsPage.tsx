import { Helmet } from 'react-helmet-async'
import { Link } from 'react-router-dom'

export function TermsPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-8 pb-10">
      <Helmet>
        <title>Kullanım koşulları | Tarifler</title>
        <meta
          name="description"
          content="Tarifler sitesini kullanırken geçerli temel kurallar."
        />
      </Helmet>

      <header className="space-y-2">
        <h1 className="font-display text-[clamp(32px,6vw,44px)] font-semibold text-ink">
          Kullanım koşulları
        </h1>
        <p className="text-base text-ink-muted">
          Herkes tarif ekleyebilir; birlikte güzel bir mutfak tutalım. İşletmeci:{' '}
          <span className="font-extrabold text-tomato">[DOLDUR — ad/unvan]</span>.
          Bu metin taslaktır; hukuki danışmanlık alın.
        </p>
      </header>

      <section className="space-y-3 rounded-[28px] bg-paper p-5 shadow-candy sm:p-6">
        <h2 className="font-display text-2xl font-semibold text-ink">
          İçerik ve telif
        </h2>
        <p className="text-sm leading-relaxed text-ink">
          Yüklediğiniz tarif, fotoğraf, video ve yorumların telif / kullanım
          hakkına sahip olduğunuzu veya yasal olarak paylaşma yetkiniz olduğunu
          kabul edersiniz. Başkasına ait içeriği izinsiz yüklemeyin.
        </p>
      </section>

      <section className="space-y-3 rounded-[28px] bg-paper p-5 shadow-candy sm:p-6">
        <h2 className="font-display text-2xl font-semibold text-ink">
          Yönetici yetkisi
        </h2>
        <p className="text-sm leading-relaxed text-ink">
          Site yöneticisi uygunsuz, yanıltıcı, yasadışı veya kurallara aykırı
          içeriği gizleyebilir veya silebilir. Otomatik rapor eşiği aşıldığında
          içerik geçici olarak gizlenebilir; yönetici inceleyip geri açabilir.
        </p>
      </section>

      <section className="space-y-3 rounded-[28px] bg-paper p-5 shadow-candy sm:p-6">
        <h2 className="font-display text-2xl font-semibold text-ink">
          İhlalde kapatma
        </h2>
        <p className="text-sm leading-relaxed text-ink">
          Tekrarlayan kötüye kullanım, spam veya yasal ihlalde ilgili içerik
          kapatılabilir; rate limit ve IP türevi hash ile erişim kısıtlanabilir.
          Üyelik olmadığı için “hesap kapatma” yerine içerik / erişim kısıtı
          uygulanır. Üyelik gelirse bu madde güncellenir.
        </p>
      </section>

      <section className="space-y-3 rounded-[28px] bg-paper p-5 shadow-candy sm:p-6">
        <h2 className="font-display text-2xl font-semibold text-ink">
          Telif / ihlal bildirimi
        </h2>
        <p className="text-sm leading-relaxed text-ink">
          Telif ihlali şüphesinde içeriği{' '}
          <Link to="/iletisim" className="font-extrabold text-tomato underline">
            iletişim
          </Link>{' '}
          sayfasındaki “Bir içeriği bildir” bölümünden veya sitedeki rapor
          özelliğiyle (sebep: telif) bildirebilirsiniz. Mevcut akış:{' '}
          <code>POST /api/reports</code>.
        </p>
      </section>

      <section className="space-y-3 rounded-[28px] bg-paper p-5 shadow-candy sm:p-6">
        <h2 className="font-display text-2xl font-semibold text-ink">
          İletişim
        </h2>
        <p className="text-sm leading-relaxed text-ink">
          <span className="font-extrabold text-tomato">[DOLDUR — e-posta]</span>
        </p>
      </section>
    </article>
  )
}
