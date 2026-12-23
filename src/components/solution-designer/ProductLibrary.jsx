import { useState } from 'react';
import { IT_PRODUCTS } from './data/products';
import { Search } from 'lucide-react';

const ProductLibrary = () => {
    const [filter, setFilter] = useState('All');
    const [search, setSearch] = useState('');

    const categories = ['All', 'Server', 'Network', 'Storage', 'UPS', 'Software'];

    const filteredProducts = IT_PRODUCTS.filter(p => {
        const matchesCategory = filter === 'All' || p.category === filter;
        const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase());
        return matchesCategory && matchesSearch;
    });

    const handleDragStart = (e, product) => {
        e.dataTransfer.setData('productId', product.id);
        e.dataTransfer.effectAllowed = 'copy';
        // Create a custom drag image if needed, or default
    };

    return (
        <div className="flex flex-col h-full gap-4">
            {/* Search & Filter */}
            <div className="flex gap-2">
                <div className="relative flex-1">
                    <Search className="absolute left-3 top-2.5 text-ink-3" size={16} />
                    <input
                        type="text"
                        placeholder="Search..."
                        className="w-full pl-9 pr-3 py-2 bg-sunken rounded-xl border-none focus:ring-2 focus:ring-brand text-sm"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>
            </div>

            <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
                {categories.map(c => (
                    <button
                        key={c}
                        onClick={() => setFilter(c)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${filter === c
                            ? 'bg-brand text-white'
                            : 'bg-sunken text-ink-3 hover:bg-line'
                            }`}
                    >
                        {c}
                    </button>
                ))}
            </div>

            {/* Product List */}
            <div className="flex-1 overflow-y-auto pr-1 space-y-3">
                {filteredProducts.map(product => (
                    <div
                        key={product.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, product)}
                        className="group cursor-grab active:cursor-grabbing bg-surface p-3 rounded-2xl border border-line transition-all flex gap-3 items-center select-none"
                    >
                        <div className="w-12 h-12 rounded-xl bg-sunken flex items-center justify-center p-1 shrink-0 overflow-hidden border border-line">
                            <img src={product.image} alt={product.name} className="w-full h-full object-contain mix-blend-multiply dark:mix-blend-normal" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <h4 className="font-semibold text-sm text-ink truncate">{product.name}</h4>
                            <p className="text-xs text-ink-3 truncate">{product.description}</p>
                            <div className="flex gap-2 mt-1.5">
                                <span className="px-1.5 py-0.5 bg-brand-soft text-brand rounded text-[11px] font-semibold">{product.u_height}U</span>
                                <span className="px-1.5 py-0.5 bg-warn-soft text-warn rounded text-[11px] font-semibold">{product.watts}W</span>
                            </div>
                        </div>
                        {/* Grab Handle Hint */}
                        <div className="opacity-0 group-hover:opacity-100 text-ink-3">
                            ⋮⋮
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default ProductLibrary;
