import { Check, Clock } from 'lucide-react'
import { Card, SectionTitle } from '../components/ui'
import { useI18n } from '../lib/i18n'

const built = {
  ar: [
    'الهوية البصرية الكاملة: شعار هندسي مخصص، زجاجية، توهج نيون محسوب، وضع داكن فقط.',
    'عربي RTL وإنجليزي LTR مع تبديل فوري وحفظ اللغة.',
    'شريط جانبي قابل للطي على الحاسوب وتنقل سفلي على الموبايل.',
    'دخول بالدعوة فقط: الإدارة تنشئ الدعوات، والصلاحية ٧ أيام، وقبول متعدد.',
    'تسجيل بالبريد وكلمة المرور مع تأكيد البريد، ورابط دخول بالبريد، واستعادة كلمة المرور.',
    'تحقق بخطوتين إلزامي عبر تطبيق مصادقة (TOTP) مع رموز استرداد.',
    'قاعدة بيانات كاملة لكل جداول المواصفة مع سياسات وصول على مستوى الصفوف (115 سياسة).',
    'لوحة العضو: أرقام حقيقية من بياناتك، مؤقت راحة يعمل، تنبيهات وتفضيلات.',
    'ملف شخصي وإعدادات: صورة، لغة، أصوات، تنبيهات، ساعات هدوء، موافقات خصوصية، تصدير بيانات، طلب حذف.',
    'لوحة إدارة: أعضاء، إيقاف/تنشيط، إعادة ضبط المصادقة، دعوات، سجل عمليات لا يُعدَّل من الواجهة.',
  ],
  en: [
    'Full visual identity: custom geometric logo, glassmorphism, controlled neon glow, dark mode only.',
    'Arabic RTL and English LTR with instant switching and saved preference.',
    'Collapsible desktop sidebar and mobile bottom navigation.',
    'Invitation-only registration: admin-created links, 7-day expiry, multi-use.',
    'Email + password sign-up with verification, magic link, password reset.',
    'Mandatory two-step verification with an authenticator app (TOTP) and recovery codes.',
    'Complete database for every table in the specification, with row-level security (115 policies).',
    'Member dashboard: real numbers from your own data, working rest timer, notifications and preferences.',
    'Profile and settings: image, language, sounds, notifications, quiet hours, privacy consent, data export, deletion request.',
    'Admin: members, suspend/reactivate, 2FA reset, invitations, an audit log that cannot be edited from the interface.',
  ],
}

const next = {
  ar: [
    'المرحلة ٢: نظام التمارين الكامل — خطط، تقسيمات، تسجيل مجموعة بمجموعة، مكتبة تمارين قابلة للبحث.',
    'المرحلة ٣: التغذية والتقدم — وجبات، ماء، رسوم بيانية، قياسات، أرقام شخصية.',
    'المرحلة ٤: لوحة الإدارة الكاملة — مكتبات المحتوى، التقارير، الدعم، إدارة الصفحة العامة.',
    'المرحلة ٥: الذكاء الاصطناعي مع موافقة صريحة، وسجل محادثات خاص.',
    'المرحلة ٦: العمل دون اتصال (IndexedDB + مزامنة)، إشعارات الدفع، النسخ الاحتياطي المشفّر.',
  ],
  en: [
    'Phase 2: the full workout system — plans, splits, set-by-set logging, searchable exercise library.',
    'Phase 3: nutrition and progress — meals, water, charts, measurements, personal records.',
    'Phase 4: the full admin dashboard — content libraries, reports, support, public page management.',
    'Phase 5: AI assistant with explicit consent and private conversation history.',
    'Phase 6: offline mode (IndexedDB + sync), push notifications, encrypted backups.',
  ],
}

export default function Roadmap() {
  const { t, lang } = useI18n()
  return (
    <div className="space-y-6">
      <div>
        <div className="kicker mb-1">{t('roadmap.title')}</div>
        <h1 className="font-display text-2xl font-700 text-chrome">{t('roadmap.title')}</h1>
        <p className="mt-1 text-sm text-chrome-muted">{t('roadmap.subtitle')}</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="card-pad">
          <SectionTitle title={t('roadmap.done')} />
          <ul className="space-y-2.5">
            {built[lang].map((x) => (
              <li key={x} className="flex items-start gap-2.5 text-[13px] leading-relaxed text-chrome-muted">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-neon" /> {x}
              </li>
            ))}
          </ul>
        </Card>
        <Card className="card-pad">
          <SectionTitle title={t('roadmap.next')} />
          <ul className="space-y-2.5">
            {next[lang].map((x) => (
              <li key={x} className="flex items-start gap-2.5 text-[13px] leading-relaxed text-chrome-muted">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-chrome-faint" /> {x}
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  )
}
