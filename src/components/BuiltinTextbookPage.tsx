import React from 'react';
import { BuiltinPageData } from '../types/classroom';

interface BuiltinTextbookPageProps {
  page: BuiltinPageData;
  bookTitle: string;
  pageNumber: number;
  totalPages: number;
}

function TextbookDiagram({ type }: { type: BuiltinPageData['diagramType'] }) {
  if (type === 'fractions') {
    return (
      <div className="flex flex-wrap items-center justify-around gap-6 rounded-xl border border-slate-200 bg-slate-50/80 p-5">
        <div className="flex flex-col items-center gap-2">
          <svg viewBox="0 0 140 140" className="h-32 w-32">
            <circle cx="70" cy="70" r="60" fill="#FFFFFF" stroke="#0F766E" strokeWidth="2.5" />
            <path d="M70 70 L70 10 A60 60 0 1 1 10 70 Z" fill="#0F766E" fillOpacity="0.22" stroke="#0F766E" strokeWidth="2" />
            <line x1="70" y1="10" x2="70" y2="130" stroke="#0F766E" strokeWidth="2" />
            <line x1="10" y1="70" x2="130" y2="70" stroke="#0F766E" strokeWidth="2" />
          </svg>
          <span className="text-sm font-semibold text-slate-700">تمثيل الكسر ٣/٤ بالقطاع الدائري</span>
        </div>

        <div className="flex flex-col items-center gap-3">
          <svg viewBox="0 0 240 60" className="h-16 w-60">
            {[0, 1, 2, 3, 4].map((idx) => (
              <rect
                key={idx}
                x={idx * 46 + 5}
                y={10}
                width={42}
                height={40}
                rx={4}
                fill={idx < 2 ? '#0284C7' : '#FFFFFF'}
                fillOpacity={idx < 2 ? 0.25 : 1}
                stroke="#0284C7"
                strokeWidth={2}
              />
            ))}
          </svg>
          <span className="text-sm font-semibold text-slate-700">شريط الكسور: ٢/٥ (جزآن من خمسة)</span>
        </div>
      </div>
    );
  }

  if (type === 'geometry') {
    return (
      <div className="flex flex-wrap items-center justify-around gap-6 rounded-xl border border-slate-200 bg-slate-50/80 p-5">
        <div className="flex flex-col items-center gap-2">
          <svg viewBox="0 0 220 130" className="h-32 w-56">
            <rect x="30" y="24" width="160" height="80" fill="#0F766E" fillOpacity="0.12" stroke="#0F766E" strokeWidth="2.5" />
            <text x="110" y="16" textAnchor="middle" className="fill-slate-700 text-xs font-semibold">الطول = ٨٠ سم</text>
            <text x="18" y="68" textAnchor="middle" className="fill-slate-700 text-xs font-semibold" transform="rotate(-90 18 68)">٥٠ سم</text>
            <line x1="30" y1="104" x2="190" y2="24" stroke="#0F766E" strokeDasharray="4 4" strokeWidth="1.5" />
          </svg>
          <span className="text-sm font-semibold text-slate-700">مستطيل أبعاده ٨٠ × ٥٠ سم</span>
        </div>

        <div className="flex flex-col items-center gap-2">
          <svg viewBox="0 0 130 130" className="h-32 w-32">
            <rect x="25" y="25" width="80" height="80" fill="#0284C7" fillOpacity="0.14" stroke="#0284C7" strokeWidth="2.5" />
            <line x1="51" y1="25" x2="51" y2="105" stroke="#0284C7" strokeOpacity="0.3" strokeWidth="1" />
            <line x1="78" y1="25" x2="78" y2="105" stroke="#0284C7" strokeOpacity="0.3" strokeWidth="1" />
            <line x1="25" y1="51" x2="105" y2="51" stroke="#0284C7" strokeOpacity="0.3" strokeWidth="1" />
            <line x1="25" y1="78" x2="105" y2="78" stroke="#0284C7" strokeOpacity="0.3" strokeWidth="1" />
            <text x="65" y="120" textAnchor="middle" className="fill-slate-700 text-xs font-semibold">طول الضلع = ٩ سم</text>
          </svg>
          <span className="text-sm font-semibold text-slate-700">مربع متساوي الأضلاع</span>
        </div>
      </div>
    );
  }

  if (type === 'solar') {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-slate-200 bg-slate-900 p-5 text-white">
        <svg viewBox="0 0 520 140" className="h-32 w-full max-w-lg">
          <circle cx="48" cy="70" r="28" fill="#F59E0B" />
          <circle cx="48" cy="70" r="34" fill="none" stroke="#F59E0B" strokeOpacity="0.35" strokeWidth="2" />
          {[
            { cx: 105, r: 5, color: '#94A3B8', name: 'عطارد' },
            { cx: 145, r: 8, color: '#FBBF24', name: 'الزهرة' },
            { cx: 195, r: 9, color: '#38BDF8', name: 'الأرض' },
            { cx: 245, r: 7, color: '#EF4444', name: 'المريخ' },
            { cx: 315, r: 19, color: '#D97706', name: 'المشتري' },
            { cx: 390, r: 15, color: '#EAB308', name: 'زحل', ring: true },
            { cx: 450, r: 11, color: '#22D3EE', name: 'أورانوس' },
            { cx: 495, r: 10, color: '#3B82F6', name: 'نبتون' },
          ].map((p) => (
            <g key={p.name}>
              {p.ring && <ellipse cx={p.cx} cy="70" rx="26" ry="7" fill="none" stroke="#FDE68A" strokeWidth="2" />}
              <circle cx={p.cx} cy="70" r={p.r} fill={p.color} />
              <text x={p.cx} y="120" textAnchor="middle" className="fill-slate-200 text-[11px] font-medium">
                {p.name}
              </text>
            </g>
          ))}
        </svg>
        <span className="text-xs text-slate-300">ترتيب الكواكب الثمانية في مداراتها حول الشمس</span>
      </div>
    );
  }

  if (type === 'plant-cell') {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-slate-200 bg-emerald-50/40 p-5">
        <svg viewBox="0 0 380 150" className="h-36 w-full max-w-md">
          <polygon points="40,25 340,25 360,75 340,125 40,125 20,75" fill="#DCFCE7" stroke="#059669" strokeWidth="5" />
          <polygon points="46,32 334,32 351,75 334,118 46,118 29,75" fill="#ECFDF5" stroke="#10B981" strokeWidth="1.5" strokeDasharray="4 3" />
          {/* Nucleus */}
          <circle cx="115" cy="75" r="24" fill="#0284C7" fillOpacity="0.25" stroke="#0284C7" strokeWidth="2" />
          <circle cx="115" cy="75" r="8" fill="#0284C7" />
          <text x="115" y="114" textAnchor="middle" className="fill-slate-800 text-[11px] font-semibold">النواة</text>
          {/* Vacuole */}
          <ellipse cx="220" cy="75" rx="52" ry="26" fill="#BAE6FD" stroke="#0284C7" strokeWidth="1.5" />
          <text x="220" y="79" textAnchor="middle" className="fill-slate-800 text-[11px] font-semibold">الفجوة العصارية</text>
          {/* Chloroplasts */}
          <ellipse cx="295" cy="52" rx="16" ry="8" fill="#16A34A" />
          <ellipse cx="295" cy="98" rx="16" ry="8" fill="#16A34A" />
          <text x="305" y="116" textAnchor="middle" className="fill-emerald-900 text-[10px] font-semibold">بلاستيدة خضراء</text>
        </svg>
        <span className="text-xs font-medium text-slate-600">مقطع تخطيطي لمكونات الخلية النباتية الأساسية</span>
      </div>
    );
  }

  if (type === 'grammar') {
    return (
      <div className="grid grid-cols-3 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-5 text-center">
        <div className="rounded-lg border border-slate-200 bg-white p-3">
          <div className="text-xs text-slate-500">الجملة الاسمية</div>
          <div className="mt-1 text-lg font-bold text-slate-900">السماءُ صافيةٌ</div>
        </div>
        <div className="rounded-lg border border-teal-200 bg-teal-50/70 p-3">
          <div className="text-xs text-teal-700">المبتدأ (مرفوع)</div>
          <div className="mt-1 text-lg font-bold text-teal-900">السماءُ</div>
        </div>
        <div className="rounded-lg border border-sky-200 bg-sky-50/70 p-3">
          <div className="text-xs text-sky-700">الخبر (مرفوع)</div>
          <div className="mt-1 text-lg font-bold text-sky-900">صافيةٌ</div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-5 text-center">
      <p className="font-display text-lg font-bold text-slate-800">
        «بالعلمِ تبني أممٌ مجدَها — وتصنعُ النورَ في داجي السُّبُلْ»
      </p>
      <p className="mt-2 text-xs text-slate-500">ضع خطاً تحت الكلمات المفتاحية واشرح الصورة الجمالية على السبورة</p>
    </div>
  );
}

export const BuiltinTextbookPage: React.FC<BuiltinTextbookPageProps> = ({
  page,
  bookTitle,
  pageNumber,
  totalPages,
}) => {
  return (
    <div
      dir="rtl"
      className="flex h-full w-full flex-col justify-between bg-white px-10 py-8 text-slate-900 select-none"
    >
      {/* Textbook Header */}
      <div>
        <div className="flex items-center justify-between border-b border-slate-200 pb-3 text-xs text-slate-500">
          <span className="font-semibold text-teal-800">{bookTitle}</span>
          <span>{page.lessonNumber}</span>
        </div>

        <div className="mt-5">
          <h2 className="font-display text-2xl font-bold text-slate-900">{page.title}</h2>
          <p className="mt-1 text-sm text-slate-600">{page.subtitle}</p>
        </div>

        {/* Textbook Content Sections */}
        <div className="mt-5 space-y-4">
          {page.sections.map((section, index) => (
            <div key={index} className="space-y-1.5">
              <h3 className="text-base font-bold text-slate-800">{section.heading}</h3>
              <p className="whitespace-pre-line text-[15px] leading-relaxed text-slate-700">
                {section.body}
              </p>
              {section.highlight && (
                <div className="mt-2 rounded-lg border border-teal-200 bg-teal-50/70 px-4 py-2.5 text-sm font-medium text-teal-950">
                  {section.highlight}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Diagram */}
        <div className="mt-5">
          <TextbookDiagram type={page.diagramType} />
        </div>

        {/* Classroom Practice Exercises (space left below for writing!) */}
        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
          <h3 className="text-sm font-bold text-slate-800">تمارين للحل على السبورة الذكية</h3>
          <ul className="mt-2.5 space-y-2 text-sm leading-relaxed text-slate-700">
            {page.exercises.map((ex, i) => (
              <li key={i}>{ex}</li>
            ))}
          </ul>
          <div className="mt-4 h-24 rounded-lg border border-dashed border-slate-300 bg-white/80 p-2 text-xs text-slate-400">
            مساحة مخصصة للكتابة والحل بالقلم
          </div>
        </div>
      </div>

      {/* Footer Page Index */}
      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-2 text-xs text-slate-400 tabular-nums">
        <span>منصة السبورة الذكية</span>
        <span>صفحة {pageNumber} من {totalPages}</span>
      </div>
    </div>
  );
};
