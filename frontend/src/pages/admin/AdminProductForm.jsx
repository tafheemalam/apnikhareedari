import { useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import * as productService from '../../services/admin/productService';
import * as categoryService from '../../services/admin/categoryService';
import * as settingService from '../../services/admin/settingService';
import * as sellerService from '../../services/admin/sellerService';
import { useToast } from '../../context/ToastContext';
import { extractErrorMessage } from '../../utils/format';
import { Input, Select, Textarea, Checkbox } from '../../components/ui/FormField';
import Button from '../../components/ui/Button';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import ProductVariationManager from './ProductVariationManager';

const todayLocal = () => new Date().toLocaleDateString('en-CA');

const emptyForm = () => ({
  category_id: '',
  name: '',
  sku: '',
  barcode: '',
  seller_id: '',
  entry_date: todayLocal(),
  short_description: '',
  description: '',
  price: '',
  sale_price: '',
  cost_price: '',
  weight: 1,
  has_variations: false,
  status: true,
  featured: false,
  new_arrival: false,
  best_seller: false,
  show_in_basket: false,
  stock_quantity: 10,
  low_stock_threshold: 5,
});

export default function AdminProductForm() {
  const { id } = useParams();
  const isEdit = !!id;
  const toast = useToast();

  const [categories, setCategories] = useState([]);
  const [sellers, setSellers] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [product, setProduct] = useState(null);
  const [newImages, setNewImages] = useState([]);
  const [newImagePreviews, setNewImagePreviews] = useState([]);
  const [newVideo, setNewVideo] = useState(null);
  const [newVideoPreview, setNewVideoPreview] = useState(null);
  const [removeVideo, setRemoveVideo] = useState(false);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [deletingImageId, setDeletingImageId] = useState(null);
  const [settingPrimaryId, setSettingPrimaryId] = useState(null);
  const [generatingSku, setGeneratingSku] = useState(false);
  const [lastCreated, setLastCreated] = useState(null);
  const imageInputRef = useRef(null);
  const videoInputRef = useRef(null);
  const [markupEnabled, setMarkupEnabled] = useState(false);
  const [markupPercent, setMarkupPercent] = useState('');
  const markupDefaults = useRef({ enabled: false, percent: '' });

  useEffect(() => {
    if (isEdit) return;
    settingService.getSettings().then((data) => {
      const pricing = data.pricing || {};
      const percent = pricing['pricing.markup_percentage'] ?? '';
      const enabled = pricing['pricing.markup_enabled'] === '1' && percent !== '';
      markupDefaults.current = { enabled, percent: enabled ? String(percent) : '' };
      setMarkupEnabled(enabled);
      setMarkupPercent(enabled ? String(percent) : '');
    });
  }, [isEdit]);

  // The form's "Price" box is the discounted amount the customer pays, which the
  // backend stores as `sale_price` (and the form's "Sale Price" box is the original
  // before-discount price, stored as `price`). Only runs while the box is ticked, so
  // existing products keep their stored prices until the admin deliberately turns it on.
  useEffect(() => {
    const cost = parseFloat(form.cost_price);
    const percent = parseFloat(markupPercent);
    if (!markupEnabled || Number.isNaN(cost) || Number.isNaN(percent)) return;
    const customerPrice = String(Math.round((cost * (1 + percent / 100)) / 10) * 10);
    setForm((f) => (f.sale_price === customerPrice ? f : { ...f, sale_price: customerPrice }));
  }, [markupEnabled, markupPercent, form.cost_price]);

  // Revoke the object URLs whenever the selection changes or the page unmounts,
  // otherwise each preview leaks memory for the life of the tab.
  useEffect(() => {
    return () => newImagePreviews.forEach((url) => URL.revokeObjectURL(url));
  }, [newImagePreviews]);

  useEffect(() => {
    if (!newVideo) {
      setNewVideoPreview(null);
      return;
    }
    const url = URL.createObjectURL(newVideo);
    setNewVideoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [newVideo]);

  function handleImageSelect(e) {
    const files = Array.from(e.target.files);
    setNewImages(files);
    setNewImagePreviews(files.map((file) => URL.createObjectURL(file)));
  }

  function handleRemoveNewImage(index) {
    setNewImages((files) => files.filter((_, i) => i !== index));
    setNewImagePreviews((previews) => previews.filter((_, i) => i !== index));
  }

  function handleVideoSelect(e) {
    setNewVideo(e.target.files[0] || null);
    setRemoveVideo(false);
  }

  async function handleGenerateSku() {
    if (!form.category_id) {
      toast.error('Pick a category first');
      return;
    }
    setGeneratingSku(true);
    try {
      const { sku } = await productService.generateSku(form.category_id);
      setForm((f) => ({ ...f, sku }));
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setGeneratingSku(false);
    }
  }

  function handleRemoveVideo() {
    setNewVideo(null);
    setRemoveVideo(true);
  }

  useEffect(() => {
    categoryService.getCategories({ per_page: 100 }).then((data) => setCategories(data.data));
    sellerService.getSellers().then(setSellers);
  }, []);

  function loadProduct() {
    productService.getProduct(id).then((data) => {
      setProduct(data);
      setForm({
        category_id: data.category.id,
        name: data.name,
        sku: data.sku,
        barcode: data.barcode || '',
        seller_id: data.seller_id ?? '',
        entry_date: data.entry_date || todayLocal(),
        short_description: data.short_description || '',
        description: data.description || '',
        price: data.price,
        sale_price: data.sale_price || '',
        cost_price: data.cost_price || '',
        weight: data.weight || '',
        has_variations: data.has_variations,
        status: data.status,
        featured: data.featured,
        new_arrival: data.new_arrival,
        best_seller: data.best_seller,
        show_in_basket: data.show_in_basket,
        stock_quantity: data.stock_quantity,
        low_stock_threshold: 5,
      });
      setLoading(false);
    });
  }

  useEffect(() => {
    if (isEdit) loadProduct();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, images: newImages, video: newVideo, remove_video: removeVideo };
      if (isEdit) {
        await productService.updateProduct(id, payload);
        toast.success('Product updated successfully');
        setNewImages([]);
        setNewImagePreviews([]);
        setNewVideo(null);
        setRemoveVideo(false);
        if (imageInputRef.current) imageInputRef.current.value = '';
        if (videoInputRef.current) videoInputRef.current.value = '';
        loadProduct();
      } else {
        const created = await productService.createProduct(payload);
        toast.success('Product created successfully');
        setLastCreated(created);
      }
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  function handleAddAnother() {
    setForm(emptyForm());
    setMarkupEnabled(markupDefaults.current.enabled);
    setMarkupPercent(markupDefaults.current.percent);
    setNewImages([]);
    setNewImagePreviews([]);
    setNewVideo(null);
    setRemoveVideo(false);
    setLastCreated(null);
    if (imageInputRef.current) imageInputRef.current.value = '';
    if (videoInputRef.current) videoInputRef.current.value = '';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleDeleteImage(imageId) {
    setDeletingImageId(imageId);
    try {
      await productService.deleteProductImage(id, imageId);
      loadProduct();
    } finally {
      setDeletingImageId(null);
    }
  }

  async function handleSetPrimary(imageId) {
    setSettingPrimaryId(imageId);
    try {
      await productService.setPrimaryImage(id, imageId);
      loadProduct();
    } finally {
      setSettingPrimaryId(null);
    }
  }

  if (loading) return <LoadingSpinner />;

  return (
    <div>
      <Link to="/admin/products" className="text-xs text-emerald-700 hover:underline">← Back to products</Link>
      <h1 className="mb-6 mt-1 text-xl font-bold text-slate-900">{isEdit ? 'Edit Product' : 'Add Product'}</h1>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-4 text-sm font-bold text-slate-900">Basic Information</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select label="Category" required value={form.category_id} onChange={(e) => setForm((f) => ({ ...f, category_id: e.target.value }))}>
              <option value="">Select category</option>
              {/* Products can only go in a leaf category — one with no subcategories of its own —
                  so a parent with children is shown only as a group label, never a selectable option. */}
              {categories.filter((c) => !c.parent_id).map((parent) => {
                const children = categories.filter((c) => c.parent_id === parent.id);
                return children.length > 0 ? (
                  <optgroup key={parent.id} label={parent.name}>
                    {children.map((child) => <option key={child.id} value={child.id}>{child.name}</option>)}
                  </optgroup>
                ) : (
                  <option key={parent.id} value={parent.id}>{parent.name}</option>
                );
              })}
            </Select>
            <Input label="Product Name" required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
            <div className="flex items-end gap-2">
              <Input
                label="SKU"
                required
                value={form.sku}
                onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value }))}
                className="flex-1"
              />
              <Button
                type="button"
                size="sm"
                variant="ghost"
                loading={generatingSku}
                disabled={!form.category_id}
                onClick={handleGenerateSku}
              >
                Generate
              </Button>
            </div>
            <Input label="Barcode" value={form.barcode} onChange={(e) => setForm((f) => ({ ...f, barcode: e.target.value }))} />
            <div>
              <Select label="Seller" value={form.seller_id} onChange={(e) => setForm((f) => ({ ...f, seller_id: e.target.value }))}>
                <option value="">No seller</option>
                {sellers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
              <Link to="/admin/sellers" className="mt-1 inline-block text-xs text-emerald-700 hover:underline">+ Add or manage sellers</Link>
            </div>
            <Input
              label="Product Entry Date"
              type="date"
              value={form.entry_date}
              onChange={(e) => setForm((f) => ({ ...f, entry_date: e.target.value }))}
            />
            <Input label="Short Description" className="sm:col-span-2" value={form.short_description} onChange={(e) => setForm((f) => ({ ...f, short_description: e.target.value }))} />
            <Textarea label="Full Description" className="sm:col-span-2" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-4 text-sm font-bold text-slate-900">Pricing</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input label="Cost Price" type="number" step="0.01" value={form.cost_price} onChange={(e) => setForm((f) => ({ ...f, cost_price: e.target.value }))} />
            <Input
              label={markupEnabled ? 'Price (calculated from Cost Price)' : 'Price (discounted, customer pays)'}
              type="number"
              step="0.01"
              readOnly={markupEnabled}
              className={markupEnabled ? '[&_input]:bg-slate-100' : ''}
              value={form.sale_price}
              onChange={(e) => setForm((f) => ({ ...f, sale_price: e.target.value }))}
            />
            <Input
              label="Sale Price (original, before discount)"
              type="number"
              step="0.01"
              required
              value={form.price}
              onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
            />
            <Input label="Weight (kg, for shipping)" type="number" step="0.01" min="0" value={form.weight} onChange={(e) => setForm((f) => ({ ...f, weight: e.target.value }))} />
            <div className="flex flex-wrap items-end gap-4 sm:col-span-3">
              <Checkbox
                label="Add value % to Cost Price"
                checked={markupEnabled}
                onChange={(e) => setMarkupEnabled(e.target.checked)}
              />
              <Input
                label="Value %"
                type="number"
                step="0.01"
                min="0"
                className="w-32"
                disabled={!markupEnabled}
                value={markupPercent}
                onChange={(e) => setMarkupPercent(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-4 text-sm font-bold text-slate-900">Flags</h2>
          <div className="flex flex-wrap gap-4">
            <Checkbox label="Active" checked={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.checked }))} />
            <Checkbox label="Featured" checked={form.featured} onChange={(e) => setForm((f) => ({ ...f, featured: e.target.checked }))} />
            <Checkbox label="New Arrival" checked={form.new_arrival} onChange={(e) => setForm((f) => ({ ...f, new_arrival: e.target.checked }))} />
            <Checkbox label="Best Seller" checked={form.best_seller} onChange={(e) => setForm((f) => ({ ...f, best_seller: e.target.checked }))} />
            <Checkbox label="Show in Basket" checked={form.show_in_basket} onChange={(e) => setForm((f) => ({ ...f, show_in_basket: e.target.checked }))} />
            <Checkbox
              label="Has Variations (Size/Color etc.)"
              checked={form.has_variations}
              disabled={isEdit}
              onChange={(e) => setForm((f) => ({ ...f, has_variations: e.target.checked }))}
            />
          </div>
        </div>

        {form.has_variations && !isEdit && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-800">
            This product has variations (e.g. Size, Color), so stock is tracked per variation instead of one
            overall quantity. Create the product first, then you'll be able to add each variation and its
            stock on the next screen.
          </div>
        )}

        {!form.has_variations && (
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="mb-4 text-sm font-bold text-slate-900">Stock</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Stock Quantity"
                type="number"
                required={!isEdit}
                disabled={isEdit}
                value={form.stock_quantity}
                onChange={(e) => setForm((f) => ({ ...f, stock_quantity: e.target.value }))}
              />
              {isEdit && <p className="self-end pb-2 text-xs text-slate-400">Adjust stock from the Inventory page.</p>}
              {!isEdit && (
                <Input
                  label="Low Stock Threshold"
                  type="number"
                  value={form.low_stock_threshold}
                  onChange={(e) => setForm((f) => ({ ...f, low_stock_threshold: e.target.value }))}
                />
              )}
            </div>
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-4 text-sm font-bold text-slate-900">Images</h2>
          {product?.images?.length > 0 && (
            <div className="mb-4 flex flex-wrap gap-3">
              {product.images.map((img) => {
                const busy = deletingImageId === img.id || settingPrimaryId === img.id;
                return (
                  <div key={img.id} className="relative h-24 w-24 overflow-hidden rounded-lg border border-slate-200">
                    <img src={img.url} alt="" className="h-full w-full object-contain" />
                    {img.is_primary && <span className="absolute left-1 top-1 rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">Primary</span>}
                    {busy && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                        <span className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                      </div>
                    )}
                    <div className="absolute inset-x-0 bottom-0 flex justify-center gap-1 bg-black/50 py-1">
                      {!img.is_primary && (
                        <button type="button" disabled={busy} onClick={() => handleSetPrimary(img.id)} className="text-[10px] font-semibold text-white hover:underline disabled:opacity-50">
                          Set primary
                        </button>
                      )}
                      <button type="button" disabled={busy} onClick={() => handleDeleteImage(img.id)} className="text-[10px] font-semibold text-red-300 hover:underline disabled:opacity-50">
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {newImagePreviews.length > 0 && (
            <div className="mb-4">
              <p className="mb-2 text-xs font-medium text-slate-600">
                {saving ? 'Uploading…' : `${newImagePreviews.length} image(s) selected — will upload when you save`}
              </p>
              <div className="flex flex-wrap gap-3">
                {newImagePreviews.map((src, i) => (
                  <div key={i} className="relative h-24 w-24 overflow-hidden rounded-lg border border-dashed border-slate-300">
                    <img src={src} alt="" className="h-full w-full object-contain" />
                    {saving ? (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                        <span className="h-6 w-6 animate-spin rounded-full border-2 border-white border-t-transparent" />
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleRemoveNewImage(i)}
                        className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/60 text-xs font-bold text-white hover:bg-black/80"
                        aria-label="Remove image"
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            multiple
            disabled={saving}
            onChange={handleImageSelect}
            className="text-sm disabled:opacity-50"
          />
          <p className="mt-1 text-xs text-slate-400">You can select multiple images. The first uploaded image becomes primary if none is set.</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-4 text-sm font-bold text-slate-900">Product Video</h2>
          {(newVideoPreview || (product?.video_url && !removeVideo)) ? (
            <div className="mb-4">
              <video src={newVideoPreview || product.video_url} controls className="h-56 w-full max-w-sm rounded-lg bg-black sm:w-auto" />
              <div className="mt-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleRemoveVideo}
                  className="text-xs font-semibold text-red-600 hover:underline disabled:opacity-50"
                >
                  {newVideoPreview ? 'Cancel selection' : 'Remove video'}
                </button>
              </div>
            </div>
          ) : (
            <p className="mb-3 text-xs text-slate-400">No video uploaded yet.</p>
          )}
          <input
            ref={videoInputRef}
            type="file"
            accept="video/mp4,video/quicktime,video/webm,video/x-m4v"
            disabled={saving}
            onChange={handleVideoSelect}
            className="text-sm disabled:opacity-50"
          />
          <p className="mt-1 text-xs text-slate-400">One short video (max 20MB) shown alongside the product images.</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" size="lg" loading={saving}>{isEdit ? 'Save Changes' : 'Create Product'}</Button>
          {!isEdit && (
            <Button type="button" variant="ghost" size="lg" disabled={!lastCreated} onClick={handleAddAnother}>
              + Add Another Product
            </Button>
          )}
        </div>

        {lastCreated && (
          <p className="text-xs text-slate-500">
            "{lastCreated.name}" was created.{' '}
            <Link to={`/admin/products/${lastCreated.id}`} className="font-medium text-emerald-700 hover:underline">
              Edit it
            </Link>{' '}
            to add variations or more photos, or click "Add Another Product" to keep going.
          </p>
        )}
      </form>

      {isEdit && product && (
        <div className="mt-6">
          <ProductVariationManager productId={id} variations={product.variations} onChange={loadProduct} />
        </div>
      )}
    </div>
  );
}
