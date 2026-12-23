import { useState } from 'react';
import { SOLUTION_BUNDLES } from './data/bundles';
import { Search, Package, ArrowRight, Download, CheckCircle2, ChevronDown, ChevronUp, Cpu, HardDrive, Monitor, ShieldCheck, Zap } from 'lucide-react';

const BundleLibrary = ({ onApplyRackTemplate, onExportBOM }) => {
    const [search, setSearch] = useState('');
    const [expandedSet, setExpandedSet] = useState(null);

    const filteredBundles = SOLUTION_BUNDLES.filter(b =>
        b.name.toLowerCase().includes(search.toLowerCase()) ||
        b.description.toLowerCase().includes(search.toLowerCase())
    );

    const formatCurrency = (amount) => new Intl.NumberFormat('th-TH', { style: 'currency', currency: 'THB', maximumFractionDigits: 0 }).format(amount);

    const handleAction = (bundle) => {
        if (bundle.isRackTemplate) {
            onApplyRackTemplate(bundle.rackItems);
        } else {
            onExportBOM(bundle);
        }
    };

    const toggleExpand = (id) => {
        setExpandedSet(expandedSet === id ? null : id);
    };

    return (
        <div className="flex flex-col h-full gap-4">
            <div className="relative">
                <Search className="absolute left-3 top-2.5 text-ink-3" size={16} />
                <input
                    type="text"
                    placeholder="Search sets (Office, Pro, SME)..."
                    className="w-full pl-9 pr-3 py-2 bg-sunken rounded-xl border-none focus:ring-2 focus:ring-brand text-sm"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />
            </div>

            <div className="flex-1 overflow-y-auto pr-1 space-y-3">
                {filteredBundles.map(bundle => {
                    const isExpanded = expandedSet === bundle.id;

                    return (
                        <div
                            key={bundle.id}
                            className="bg-surface rounded-2xl border border-line transition-all flex flex-col overflow-hidden"
                        >
                            <div className="p-4 flex flex-col">
                                <div className="flex justify-between items-start mb-2">
                                    <span className="px-2 py-0.5 bg-brand/10 text-brand rounded text-[11px] font-semibold">{bundle.category}</span>
                                    {bundle.tag && <span className="text-[11px] font-semibold text-warm-green-dark flex items-center gap-1"><CheckCircle2 size={10} /> {bundle.tag}</span>}
                                </div>

                                <h3 className="font-semibold text-sm text-ink mb-1">{bundle.name}</h3>
                                <p className="text-xs text-ink-3 mb-3 line-clamp-2">{bundle.description}</p>

                                {/* Action Buttons */}
                                <div className="flex gap-2">
                                    <button
                                        onClick={() => toggleExpand(bundle.id)}
                                        className="flex-1 py-1.5 bg-sunken rounded-lg text-[11px] font-semibold text-ink-3 hover:text-brand transition-colors flex items-center justify-center gap-1 border border-transparent hover:border-brand/20"
                                    >
                                        {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                                        {isExpanded ? 'Hide Details' : 'View Full Specs'}
                                    </button>
                                </div>
                            </div>

                            {/* Detailed Specs Area */}
                            {isExpanded && (
                                <div className="px-4 pb-4 animate-in slide-in-from-top-2 duration-300">
                                    <div className="bg-sunken rounded-xl p-3 space-y-3">
                                        {bundle.isRackTemplate ? (
                                            <div className="space-y-2">
                                                <p className="text-[11px] font-semibold text-brand border-b border-brand/20 pb-1 flex items-center gap-1">
                                                    <Package size={12} /> Enterprise Components
                                                </p>
                                                {bundle.rackItems.map((item, idx) => (
                                                    <div key={idx} className="flex justify-between text-[11px]">
                                                        <span className="text-ink font-semibold">• {item.id}</span>
                                                        <span className="text-ink-3">Pos: {item.uPosition}U</span>
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            bundle.items.map((item, idx) => (
                                                <div key={idx} className="space-y-1.5 pt-2 first:pt-0 border-t border-line first:border-none">
                                                    <div className="flex justify-between items-center">
                                                        <span className="text-xs font-semibold text-ink">{item.name} <span className="text-brand">x{item.qty}</span></span>
                                                    </div>

                                                    {typeof item.specs === 'object' ? (
                                                        <div className="grid grid-cols-2 gap-x-2 gap-y-1">
                                                            <div className="flex items-center gap-1.5 text-[11px] text-ink-3">
                                                                <Cpu size={10} className="text-brand" /> {item.specs.cpu}
                                                            </div>
                                                            <div className="flex items-center gap-1.5 text-[11px] text-ink-3">
                                                                <Zap size={10} className="text-brand" /> {item.specs.ram}
                                                            </div>
                                                            <div className="flex items-center gap-1.5 text-[11px] text-ink-3">
                                                                <HardDrive size={10} className="text-brand" /> {item.specs.storage}
                                                            </div>
                                                            <div className="flex items-center gap-1.5 text-[11px] text-ink-3">
                                                                <Monitor size={10} className="text-brand" /> {item.specs.display}
                                                            </div>
                                                            <div className="col-span-2 flex items-center gap-1.5 text-[11px] text-ink-3 mt-1">
                                                                <ShieldCheck size={10} className="text-brand" /> {item.specs.os}
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <p className="text-[11px] text-ink-3 italic">• {item.specs}</p>
                                                    )}
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* Bottom Footer */}
                            <div className="p-4 pt-3 flex items-center justify-between border-t border-line bg-sunken mt-auto">
                                <span className="font-semibold text-sm text-ink">{formatCurrency(bundle.totalPrice)}</span>
                                <button
                                    onClick={() => handleAction(bundle)}
                                    className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all flex items-center gap-1
                                        ${bundle.isRackTemplate ? 'bg-brand text-white hover:bg-brand/80' : 'bg-warm-blue text-white hover:bg-warm-blue/80'}
                                    `}
                                >
                                    {bundle.isRackTemplate ? <><Package size={12} /> Apply Set</> : <><Download size={12} /> Get BOM</>}
                                    <ArrowRight size={10} />
                                </button>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default BundleLibrary;
