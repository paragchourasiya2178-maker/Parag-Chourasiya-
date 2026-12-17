import React, { useState } from 'react';
import { Product, ProductCategory, UserRole } from '../../types';
import { 
  Package, 
  Plus, 
  Search, 
  Filter, 
  AlertTriangle, 
  Calendar, 
  Tag, 
  X, 
  Layers, 
  TrendingUp,
  ShieldCheck,
  CheckCircle2,
  Image as ImageIcon
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

interface ProductViewProps {
  products: Product[];
  onSaveProduct: (product: Product) => void;
  userRole: UserRole;
}

export const ProductView: React.FC<ProductViewProps> = ({
  products,
  onSaveProduct,
  userRole
}) => {
  const { t, translateCategory } = useLanguage();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [showLowStockOnly, setShowLowStockOnly] = useState(false);

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Partial<Product>>({
    id: `PROD-${500 + products.length + 1}`,
    productName: '',
    category: 'Bio-Stimulants',
    packing: '1 L',
    hsn: '3808',
    gstRate: 18,
    purchasePrice: 300,
    salePrice: 450,
    mrp: 600,
    stock: 50,
    minStockAlert: 20,
    batches: [{
      batchNumber: `MC-BATCH-${Date.now().toString().slice(-4)}`,
      mfgDate: new Date().toISOString().split('T')[0],
      expiryDate: '2028-01-01',
      quantity: 50
    }],
    targetCrops: ['Paddy', 'Wheat', 'Cotton'],
    pesticideCategory: 'Broad Spectrum',
    activeIngredient: ''
  });

  const categories: ProductCategory[] = [
    'Insecticides',
    'Fungicides',
    'Herbicides',
    'Bio-Stimulants',
    'Micronutrients',
    'Chemical Fertilizers',
    'Seeds'
  ];

  const filteredProducts = products.filter(p => {
    const matchesSearch = 
      p.productName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.hsn.includes(searchTerm) ||
      (p.activeIngredient && p.activeIngredient.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesCategory = selectedCategory === 'ALL' || p.category === selectedCategory;
    const matchesLowStock = !showLowStockOnly || p.stock <= p.minStockAlert;

    return matchesSearch && matchesCategory && matchesLowStock;
  });

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct.productName || !editingProduct.hsn) {
      alert(t.product.alertRequired);
      return;
    }

    const newProduct: Product = {
      id: editingProduct.id || `PROD-${500 + products.length + 1}`,
      productName: editingProduct.productName!,
      category: (editingProduct.category as ProductCategory) || 'Bio-Stimulants',
      packing: editingProduct.packing || '1 L',
      hsn: editingProduct.hsn!,
      gstRate: Number(editingProduct.gstRate) || 18,
      purchasePrice: Number(editingProduct.purchasePrice) || 0,
      salePrice: Number(editingProduct.salePrice) || 0,
      mrp: Number(editingProduct.mrp) || 0,
      stock: Number(editingProduct.stock) || 0,
      minStockAlert: Number(editingProduct.minStockAlert) || 15,
      batches: editingProduct.batches || [
        {
          batchNumber: `BATCH-${Date.now().toString().slice(-4)}`,
          mfgDate: new Date().toISOString().split('T')[0],
          expiryDate: '2028-01-01',
          quantity: Number(editingProduct.stock) || 0
        }
      ],
      imageUrl: editingProduct.imageUrl || 'https://images.unsplash.com/photo-1585314062340-f1a5a7c9328d?w=300&q=80',
      targetCrops: editingProduct.targetCrops || ['Paddy', 'Wheat', 'Cotton'],
      pesticideCategory: editingProduct.pesticideCategory,
      activeIngredient: editingProduct.activeIngredient
    };

    onSaveProduct(newProduct);
    setShowModal(false);
  };

  return (
    <div className="space-y-6">
      
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center space-x-2 text-purple-700 text-xs font-bold uppercase tracking-wider mb-1">
            <Package className="w-4 h-4" />
            <span>{t.product.moduleTag}</span>
          </div>
          <h2 className="text-xl font-black text-slate-900">
            {t.product.title}
          </h2>
          <p className="text-xs text-slate-500">
            {t.product.subtitle}
          </p>
        </div>

        <button
          onClick={() => {
            setEditingProduct({
              id: `PROD-${500 + products.length + 1}`,
              productName: '',
              category: 'Bio-Stimulants',
              packing: '1 L',
              hsn: '3808',
              gstRate: 18,
              purchasePrice: 300,
              salePrice: 450,
              mrp: 600,
              stock: 50,
              minStockAlert: 20,
              batches: [{
                batchNumber: `MC-BATCH-${Date.now().toString().slice(-4)}`,
                mfgDate: new Date().toISOString().split('T')[0],
                expiryDate: '2028-01-01',
                quantity: 50
              }],
              targetCrops: ['Paddy', 'Wheat', 'Cotton'],
              pesticideCategory: 'Broad Spectrum',
              activeIngredient: ''
            });
            setShowModal(true);
          }}
          className="px-4 py-2 bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center space-x-1.5 cursor-pointer self-start md:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{t.product.addNewProduct}</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={t.product.searchPlaceholder}
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-purple-500 font-medium"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none font-semibold text-slate-700"
          >
            <option value="ALL">{t.product.allCategories}</option>
            {categories.map(c => (
              <option key={c} value={c}>{translateCategory(c)}</option>
            ))}
          </select>

          <button
            onClick={() => setShowLowStockOnly(!showLowStockOnly)}
            className={`px-3 py-2 text-xs font-bold rounded-xl border transition-colors flex items-center space-x-1.5 ${
              showLowStockOnly 
                ? 'bg-red-600 text-white border-red-600' 
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>{t.product.lowStockOnly}</span>
          </button>
        </div>
      </div>

      {/* Products Table Required Fields: ProductID, ProductName, Category, Packing, HSN, GST, PurchasePrice, SalePrice, MRP, Stock, ImageURL */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-900 text-white text-[11px] font-bold uppercase tracking-wider">
                <th className="p-3">{t.product.thProductId}</th>
                <th className="p-3">{t.product.thProductName}</th>
                <th className="p-3">{t.product.thCategoryPacking}</th>
                <th className="p-3 text-center">{t.product.thHsn}</th>
                <th className="p-3 text-center">{t.product.thGstPct}</th>
                <th className="p-3 text-right">{t.product.thPurchasePrice}</th>
                <th className="p-3 text-right">{t.product.thSalePrice}</th>
                <th className="p-3 text-right">{t.product.thMrp}</th>
                <th className="p-3 text-center">{t.product.thAvailableStock}</th>
                <th className="p-3 text-center">{t.product.thActions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-700">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={10} className="p-8 text-center text-slate-400">
                    {t.product.noProducts}
                  </td>
                </tr>
              ) : (
                filteredProducts.map((prod) => {
                  const isLowStock = prod.stock <= prod.minStockAlert;
                  const firstBatch = prod.batches && prod.batches[0];

                  return (
                    <tr key={prod.id} className="hover:bg-slate-50 transition-colors">
                      <td className="p-3 font-extrabold text-purple-900 whitespace-nowrap">
                        {prod.id}
                      </td>
                      <td className="p-3">
                        <div className="font-bold text-slate-900 text-sm">{prod.productName}</div>
                        {prod.activeIngredient && (
                          <div className="text-[11px] text-slate-500 italic">
                            {prod.activeIngredient}
                          </div>
                        )}
                        {firstBatch && (
                          <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                            Batch: {firstBatch.batchNumber} (Exp: {firstBatch.expiryDate})
                          </div>
                        )}
                      </td>
                      <td className="p-3">
                        <span className="inline-block px-2 py-0.5 rounded bg-purple-50 text-purple-800 text-[10px] font-bold border border-purple-200">
                          {translateCategory(prod.category)}
                        </span>
                        <div className="text-slate-500 font-semibold mt-0.5">{prod.packing}</div>
                      </td>
                      <td className="p-3 text-center font-mono font-bold text-slate-800">
                        {prod.hsn}
                      </td>
                      <td className="p-3 text-center">
                        <span className="font-extrabold text-slate-900 px-2 py-0.5 bg-slate-100 rounded">
                          {prod.gstRate}%
                        </span>
                      </td>
                      <td className="p-3 text-right font-semibold text-slate-600 tabular-nums">
                        ₹{prod.purchasePrice}
                      </td>
                      <td className="p-3 text-right font-extrabold text-emerald-800 text-sm tabular-nums">
                        ₹{prod.salePrice}
                      </td>
                      <td className="p-3 text-right font-bold text-slate-500 line-through tabular-nums">
                        ₹{prod.mrp}
                      </td>
                      <td className="p-3 text-center">
                        <span className={`inline-block font-black text-xs px-2.5 py-1 rounded-full ${
                          isLowStock 
                            ? 'bg-red-100 text-red-800 border border-red-300 animate-pulse' 
                            : 'bg-emerald-100 text-emerald-800'
                        }`}>
                          {prod.stock} {t.product.units}
                        </span>
                        {isLowStock && (
                          <span className="block text-[9px] font-bold text-red-600 mt-0.5">{t.product.reorderAlert}</span>
                        )}
                      </td>
                      <td className="p-3 text-center">
                        <button
                          onClick={() => {
                            setEditingProduct(prod);
                            setShowModal(true);
                          }}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-lg transition-colors text-xs"
                        >
                          {t.product.edit}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Product Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-4 border border-slate-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                {editingProduct.id && products.some(p => p.id === editingProduct.id) ? t.product.editSpecTitle : t.product.addSpecTitle}
              </h3>
              <button onClick={() => setShowModal(false)} className="p-1 text-slate-400 hover:bg-slate-100 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t.product.productId}</label>
                  <input
                    type="text"
                    value={editingProduct.id}
                    disabled
                    className="w-full p-2 bg-slate-100 border border-slate-200 rounded-xl font-mono text-slate-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t.product.category}</label>
                  <select
                    value={editingProduct.category}
                    onChange={(e) => setEditingProduct({ ...editingProduct, category: e.target.value as any })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl outline-none font-semibold text-slate-800"
                  >
                    {categories.map(c => (
                      <option key={c} value={c}>{translateCategory(c)}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">{t.product.commercialName}</label>
                <input
                  type="text"
                  required
                  value={editingProduct.productName}
                  onChange={(e) => setEditingProduct({ ...editingProduct, productName: e.target.value })}
                  placeholder="Micro Crop Humic Power / CropGuard Chlorpyrifos"
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl outline-none font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t.product.activeIngredient}</label>
                  <input
                    type="text"
                    value={editingProduct.activeIngredient || ''}
                    onChange={(e) => setEditingProduct({ ...editingProduct, activeIngredient: e.target.value })}
                    placeholder="Chlorpyrifos 50% + Cypermethrin 5% EC"
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t.product.packingSize}</label>
                  <input
                    type="text"
                    required
                    value={editingProduct.packing}
                    onChange={(e) => setEditingProduct({ ...editingProduct, packing: e.target.value })}
                    placeholder="1 L / 500 ml / 50 kg Bag"
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t.product.hsnCode}</label>
                  <input
                    type="text"
                    required
                    value={editingProduct.hsn}
                    onChange={(e) => setEditingProduct({ ...editingProduct, hsn: e.target.value })}
                    placeholder="3808 / 3105"
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t.product.gstRatePct}</label>
                  <select
                    value={editingProduct.gstRate}
                    onChange={(e) => setEditingProduct({ ...editingProduct, gstRate: Number(e.target.value) })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-extrabold text-slate-800"
                  >
                    <option value={0}>0% (Seeds / Exempt)</option>
                    <option value={5}>5% GST</option>
                    <option value={12}>12% GST</option>
                    <option value={18}>18% GST</option>
                    <option value={28}>28% GST</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t.product.purchasePriceInr}</label>
                  <input
                    type="number"
                    value={editingProduct.purchasePrice}
                    onChange={(e) => setEditingProduct({ ...editingProduct, purchasePrice: Number(e.target.value) })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t.product.salePriceInr}</label>
                  <input
                    type="number"
                    value={editingProduct.salePrice}
                    onChange={(e) => setEditingProduct({ ...editingProduct, salePrice: Number(e.target.value) })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-extrabold text-emerald-800"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t.product.mrpInr}</label>
                  <input
                    type="number"
                    value={editingProduct.mrp}
                    onChange={(e) => setEditingProduct({ ...editingProduct, mrp: Number(e.target.value) })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t.product.initialStock}</label>
                  <input
                    type="number"
                    value={editingProduct.stock}
                    onChange={(e) => setEditingProduct({ ...editingProduct, stock: Number(e.target.value) })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t.product.minReorderAlert}</label>
                  <input
                    type="number"
                    value={editingProduct.minStockAlert}
                    onChange={(e) => setEditingProduct({ ...editingProduct, minStockAlert: Number(e.target.value) })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-slate-600 font-bold"
                >
                  {t.product.cancel}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-purple-700 hover:bg-purple-800 text-white font-bold rounded-xl shadow-md"
                >
                  {t.product.saveSpecification}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
