import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom'
import { Layout } from '@/components/Layout'
import { AccountPage } from '@/pages/AccountPage'
import { AdminPage } from '@/pages/AdminPage'
import { ContactPage } from '@/pages/ContactPage'
import { HomePage } from '@/pages/HomePage'
import { ForgotPasswordPage } from '@/pages/ForgotPasswordPage'
import { LoginPage } from '@/pages/LoginPage'
import { MyRecipesPage } from '@/pages/MyRecipesPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { PrivacyPage } from '@/pages/PrivacyPage'
import { RecipeDetailPage } from '@/pages/RecipeDetailPage'
import { RecipeEditPage } from '@/pages/RecipeEditPage'
import { RecipeFormPage } from '@/pages/RecipeFormPage'
import { RecipeListPage } from '@/pages/RecipeListPage'
import { RegisterPage } from '@/pages/RegisterPage'
import { ResetPasswordPage } from '@/pages/ResetPasswordPage'
import { TermsPage } from '@/pages/TermsPage'

function LegacyEditRedirect() {
  const { slug = '' } = useParams<{ slug: string }>()
  return <Navigate to={`/tarif/${slug}/duzenle`} replace />
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="admin" element={<AdminPage />} />
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="tarifler" element={<RecipeListPage />} />
          <Route path="tarif/:slug/duzenle" element={<RecipeEditPage />} />
          <Route path="tarif/:slug" element={<RecipeDetailPage />} />
          <Route path="tarif-ekle" element={<RecipeFormPage />} />
          <Route path="tariflerim" element={<MyRecipesPage />} />
          <Route path="giris" element={<LoginPage />} />
          <Route path="kayit" element={<RegisterPage />} />
          <Route path="sifremi-unuttum" element={<ForgotPasswordPage />} />
          <Route path="sifre-sifirla" element={<ResetPasswordPage />} />
          <Route path="hesabim" element={<AccountPage />} />
          <Route path="gizlilik" element={<PrivacyPage />} />
          <Route path="kullanim-kosullari" element={<TermsPage />} />
          <Route path="iletisim" element={<ContactPage />} />
          <Route path="recipes/new" element={<Navigate to="/tarif-ekle" replace />} />
          <Route path="recipes/:slug/edit" element={<LegacyEditRedirect />} />
          <Route path="404" element={<NotFoundPage />} />
          <Route path="*" element={<Navigate to="/404" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
