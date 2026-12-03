import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowRightLeft } from 'lucide-react';
import Navbar from '../../Components/layouts/Navbar';
import RegisterTab from '../../Components/handover/RegisterTab';

const TABS = [
  { id: 'register', label: 'Register' },
  { id: 'cases', label: 'Cases' },
];

// Task 8 replaces this placeholder with the cases list.
function CasesTabPlaceholder() {
  return (
    <div data-testid="cases-placeholder" className="bg-white rounded-xl border border-gray-100 p-12 text-center text-gray-500">
      Handover cases are coming soon.
    </div>
  );
}

export default function HandoverPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = TABS.some((t) => t.id === searchParams.get('tab')) ? searchParams.get('tab') : 'register';

  const selectTab = (id) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', id);
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-12">
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <header className="mb-6">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 flex items-center gap-3">
            <ArrowRightLeft className="h-7 w-7 text-indigo-600" aria-hidden="true" />
            Handover
          </h1>
          <p className="mt-1 text-sm text-gray-600 max-w-2xl">
            Record what each person holds, and hand it over cleanly when they leave.
          </p>
        </header>

        <div role="tablist" aria-label="Handover sections" className="flex gap-2 mb-6 border-b border-gray-200">
          {TABS.map((t) => {
            const active = t.id === tab;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                id={`handover-tab-${t.id}`}
                aria-selected={active}
                aria-controls={`handover-panel-${t.id}`}
                onClick={() => selectTab(t.id)}
                className={`px-4 py-2.5 min-h-[44px] text-sm font-semibold border-b-2 -mb-px transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-t-lg ${
                  active ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-gray-600 hover:text-gray-900'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <div role="tabpanel" id={`handover-panel-${tab}`} aria-labelledby={`handover-tab-${tab}`}>
          {tab === 'register' ? <RegisterTab /> : <CasesTabPlaceholder />}
        </div>
      </main>
    </div>
  );
}
