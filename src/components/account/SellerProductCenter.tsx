import { useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent } from 'react';
import { AlertCircle, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, CheckCircle2, Eye, ImagePlus, LoaderCircle, Package, Plus, Save, Send, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAccount } from '@/lib/account-context';
import {
  archiveSellerProduct, createSellerProduct, fetchSellerBrands, fetchSellerCategories,
  fetchSellerProduct, fetchSellerProducts, publishSellerProduct, removeSellerProductImage,
  reorderSellerProductImages, replaceSellerProductImage, updateSellerProduct,
  uploadSellerProductImage, type BackendProduct, type CreateSellerProductInput,
  type ProductCurrency, type SellerBrand, type SellerCategory,
} from '@/lib/seller-api';
import { ApiError } from '@/lib/api-client';

const sections = [
  ['identity', 'Product Identity'], ['images', 'Product Images'], ['description', 'Product Description'],
  ['details', 'Product Details'], ['variations', 'Variations'], ['sales', 'Sales Information'],
  ['shipping', 'Shipping & Packaging'], ['origin', 'Origin & Compliance'], ['review', 'Review & Submit'],
] as const;
type SectionId = typeof sections[number][0];
type AttributeRow = { name: string; value: string; required: boolean };
type VariantRow = { name: string; sku: string; wholesalePrice: string; retailPrice: string; stockQuantity: string; moq: string; imageIndex: string; isActive: boolean };
type TierRow = { minimum: string; maximum: string; price: string; currency: ProductCurrency; rfq: boolean };
type ImageItem = { id?: string | undefined; url: string; file?: File | undefined; isPrimary?: boolean | undefined };

type ProductForm = {
  name: string; categoryId: string; productType: string; subcategory: string; brandId: string; manufacturer: string;
  condition: string; sellerSku: string; barcode: string; keywords: string; tags: string; variationEnabled: boolean; variationTheme: string;
  shortDescription: string; description: string; highlights: string[]; benefits: string; materials: string; craftsmanship: string; intendedUse: string; productionInfo: string;
  retailPrice: string; salePrice: string; wholesalePrice: string; currency: ProductCurrency; stock: string; availability: string; moq: string; wholesaleEnabled: boolean;
  sampleAvailable: boolean; customization: boolean; capacity: string; quoteOnly: boolean; tiers: TierRow[]; leadDays: string;
  packaging: string; weightGrams: string; lengthCm: string; widthCm: string; heightCm: string; dispatchOrigin: string; destinations: string; shippingArrangement: string;
  country: string; region: string; productionLocation: string; maker: string; workshop: string; productionMethod: string; craftTechnique: string; storyTitle: string; story: string;
  certifications: string; attributes: AttributeRow[]; variants: VariantRow[];
};

const emptyForm = (country = ''): ProductForm => ({
  name: '', categoryId: '', productType: '', subcategory: '', brandId: '', manufacturer: '', condition: 'New', sellerSku: '', barcode: '', keywords: '', tags: '', variationEnabled: false, variationTheme: 'Color',
  shortDescription: '', description: '', highlights: ['', '', '', '', ''], benefits: '', materials: '', craftsmanship: '', intendedUse: '', productionInfo: '',
  retailPrice: '', salePrice: '', wholesalePrice: '', currency: 'USD', stock: '0', availability: 'In Stock', moq: '1', wholesaleEnabled: true,
  sampleAvailable: false, customization: false, capacity: '', quoteOnly: false, tiers: [{ minimum: '1', maximum: '4', price: '', currency: 'USD', rfq: false }, { minimum: '5', maximum: '19', price: '', currency: 'USD', rfq: false }], leadDays: '14',
  packaging: '', weightGrams: '', lengthCm: '', widthCm: '', heightCm: '', dispatchOrigin: country, destinations: '', shippingArrangement: '',
  country, region: '', productionLocation: '', maker: '', workshop: '', productionMethod: '', craftTechnique: '', storyTitle: '', story: '', certifications: '',
  attributes: [], variants: [],
});

function record(value: unknown): any {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
function text(value: unknown): string { return typeof value === 'string' ? value : ''; }
function bool(value: unknown): boolean { return value === true; }
function statusLabel(product: BackendProduct): string {
  if (product.status === 'PENDING_APPROVAL') return 'PENDING_REVIEW';
  if (product.status === 'ACTIVE') return 'APPROVED';
  if (product.status === 'DRAFT' && product.rejectionReason) return 'CHANGES_REQUESTED';
  if (product.status === 'ARCHIVED' && product.rejectionReason) return 'SUSPENDED';
  return product.status;
}
function statusTone(status: string): string {
  if (status === 'APPROVED' || status === 'ACTIVE') return 'bg-emerald-50 text-emerald-800';
  if (status === 'PENDING_REVIEW' || status === 'UNDER_REVIEW') return 'bg-blue-50 text-blue-800';
  if (status === 'REJECTED' || status === 'CHANGES_REQUESTED') return 'bg-red-50 text-red-800';
  return 'bg-stone-100 text-stone-700';
}
function fromProduct(product: BackendProduct, sellerCountry = ''): ProductForm {
  const root = record(product.artisanStory);
  const meta = record(root.listingDetails);
  const identity = record(meta.identity);
  const details = record(meta.description);
  const sales = record(meta.sales);
  const shipping = record(meta.shipping);
  const origin = record(meta.origin);
  const variation = record(meta.variations);
  const rawTiers: unknown[] = Array.isArray(sales.tiers) ? sales.tiers : [];
  const rawAttrs = product.attributes ?? [];
  const rawVariants = product.variants ?? [];
  const dimensions = record(meta.dimensionsCm);
  return {
    ...emptyForm(sellerCountry), name: product.name, categoryId: product.categoryId ?? '', productType: text(identity.type), subcategory: text(identity.subcategory), brandId: product.brandId ?? '', manufacturer: text(identity.manufacturer),
    condition: text(identity.condition) || 'New', sellerSku: text(identity.sellerSku), barcode: text(identity.barcode), keywords: text(identity.keywords), tags: text(identity.tags),
    variationEnabled: bool(variation.enabled), variationTheme: text(variation.theme) || 'Color',
    shortDescription: text(details.shortDescription), description: product.description ?? '',
    highlights: Array.isArray(details.highlights) ? [...details.highlights.map(text), '', '', '', '', ''].slice(0, 5) : ['', '', '', '', ''],
    benefits: text(details.benefits), materials: text(details.materials), craftsmanship: text(details.craftsmanship), intendedUse: text(details.intendedUse), productionInfo: text(details.productionInfo),
    retailPrice: product.retailPriceMinorUnits ? (Number(product.retailPriceMinorUnits) / 100).toFixed(2) : '', salePrice: text(sales.salePrice),
    wholesalePrice: (Number(product.wholesalePriceMinorUnits) / 100).toFixed(2), currency: (product.priceCurrency as ProductCurrency) ?? 'USD',
    stock: String(product.inventory?.quantityOnHand ?? 0), availability: text(sales.availability) || 'In Stock', moq: String(product.moq), wholesaleEnabled: sales.wholesaleEnabled !== false,
    sampleAvailable: bool(sales.sampleAvailable), customization: bool(sales.customization), capacity: text(sales.capacity), quoteOnly: bool(sales.quoteOnly),
    tiers: rawTiers.length ? rawTiers.map((entry) => { const tier = record(entry); return { minimum: text(tier.minimum), maximum: text(tier.maximum), price: text(tier.price), currency: (text(tier.currency) as ProductCurrency) || 'USD', rfq: bool(tier.rfq) }; }) : emptyForm().tiers,
    leadDays: String(product.productionLeadDays), packaging: product.packagingInfo ?? '', weightGrams: String(product.weightGrams ?? ''),
    lengthCm: text(dimensions.length), widthCm: text(dimensions.width), heightCm: text(dimensions.height), dispatchOrigin: text(shipping.dispatchOrigin) || sellerCountry,
    destinations: text(shipping.destinations), shippingArrangement: text(shipping.arrangement),
    country: product.countryOfOrigin, region: text(origin.region), productionLocation: text(origin.productionLocation), maker: text(origin.maker), workshop: text(origin.workshop),
    productionMethod: text(origin.productionMethod), craftTechnique: text(origin.craftTechnique), storyTitle: text(root.title), story: text(root.body),
    certifications: (product.certificationRecords ?? []).map((cert) => cert.name).join('\n'),
    attributes: rawAttrs.map((attribute) => ({ name: attribute.name, value: attribute.value, required: bool(record(meta.attributeRules)[attribute.name]) })),
    variants: rawVariants.map((variant) => ({ name: variant.name, sku: variant.sku ?? '', wholesalePrice: variant.wholesalePriceMinorUnits ? (Number(variant.wholesalePriceMinorUnits) / 100).toFixed(2) : '', retailPrice: variant.retailPriceMinorUnits ? (Number(variant.retailPriceMinorUnits) / 100).toFixed(2) : '', stockQuantity: String(variant.stockQuantity), moq: String(variant.moq ?? product.moq), imageIndex: '', isActive: variant.isActive })),
  };
}

function toInput(form: ProductForm): CreateSellerProductInput {
  const validAttributes = form.attributes.filter((attribute) => attribute.name.trim() && attribute.value.trim());
  const validVariants = form.variants.filter((variant) => variant.name.trim()).map((variant) => ({
    name: variant.name.trim(), ...(variant.sku.trim() ? { sku: variant.sku.trim() } : {}),
    ...(variant.wholesalePrice ? { wholesalePrice: variant.wholesalePrice } : {}), ...(variant.retailPrice ? { retailPrice: variant.retailPrice } : {}),
    priceCurrency: form.currency, moq: Number(variant.moq || form.moq), stockQuantity: Number(variant.stockQuantity || 0), isActive: variant.isActive,
  }));
  const certificationRecords = form.certifications.split('\n').map((name) => name.trim()).filter(Boolean).map((name) => ({ name }));
  const listingDetails = {
    identity: { type: form.productType, subcategory: form.subcategory, manufacturer: form.manufacturer, condition: form.condition, sellerSku: form.sellerSku, barcode: form.barcode, keywords: form.keywords, tags: form.tags },
    description: { shortDescription: form.shortDescription, highlights: form.highlights.map((item) => item.trim()).filter(Boolean).slice(0, 5), benefits: form.benefits, materials: form.materials, craftsmanship: form.craftsmanship, intendedUse: form.intendedUse, productionInfo: form.productionInfo },
    variations: { enabled: form.variationEnabled, theme: form.variationTheme, variantImages: form.variants.map((variant) => variant.imageIndex) },
    sales: { salePrice: form.salePrice, availability: form.availability, wholesaleEnabled: form.wholesaleEnabled, sampleAvailable: form.sampleAvailable, customization: form.customization, capacity: form.capacity, quoteOnly: form.quoteOnly, tiers: form.tiers },
    shipping: { dispatchOrigin: form.dispatchOrigin, destinations: form.destinations, arrangement: form.shippingArrangement },
    dimensionsCm: { length: form.lengthCm, width: form.widthCm, height: form.heightCm },
    origin: { region: form.region, productionLocation: form.productionLocation, maker: form.maker, workshop: form.workshop, productionMethod: form.productionMethod, craftTechnique: form.craftTechnique, provenanceStatus: 'UNVERIFIED' },
    attributeRules: Object.fromEntries(validAttributes.map((attribute) => [attribute.name, attribute.required])),
  };
  return {
    name: form.name.trim(), description: form.description.trim(), wholesalePrice: form.wholesalePrice,
    priceCurrency: form.currency, moq: Number(form.moq || 1), countryOfOrigin: form.country.trim(), productionLeadDays: Number(form.leadDays || 0),
    initialStock: Number(form.stock || 0), ...(form.categoryId ? { categoryId: form.categoryId } : {}), ...(form.brandId ? { brandId: form.brandId } : {}),
    ...(form.retailPrice ? { retailPrice: form.retailPrice } : {}), ...(form.packaging ? { packagingInfo: form.packaging } : {}),
    ...(form.weightGrams ? { weightGrams: Number(form.weightGrams) } : {}), listingDetails,
    artisanStory: { title: form.storyTitle, body: form.story, makerName: form.maker, workshop: form.workshop, productionMethod: form.productionMethod, craftTechnique: form.craftTechnique },
    attributes: validAttributes.map(({ name, value }) => ({ name: name.trim(), value: value.trim() })), variants: form.variationEnabled ? validVariants : [], certificationRecords,
  };
}

function Field({ label, help, children }: { label: string; help?: string | undefined; children: React.ReactNode }) {
  return <label className="block text-sm font-medium text-[#252525]">{label}{children}<span className="mt-1 block text-xs font-normal leading-5 text-stone-500">{help}</span></label>;
}
function TextField(props: React.ComponentProps<typeof Input> & { label: string; help?: string | undefined }) {
  const { label, help, ...input } = props;
  return <Field label={label} help={help}><Input {...input} className={`mt-1 ${input.className ?? ''}`} /></Field>;
}
function TextAreaField({ label, value, onChange, help, rows = 4, maxLength }: { label: string; value: string; onChange: (value: string) => void; help?: string | undefined; rows?: number; maxLength?: number }) {
  return <Field label={label} help={help}><textarea rows={rows} maxLength={maxLength} value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-normal outline-none focus:border-[#B89552] focus:ring-2 focus:ring-[#B89552]/20" /></Field>;
}
function SelectField({ label, value, onChange, children, help }: { label: string; value: string; onChange: (value: string) => void; children: React.ReactNode; help?: string | undefined }) {
  return <Field label={label} help={help}><select value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm font-normal outline-none focus:border-[#B89552]">{children}</select></Field>;
}

export function SellerProductCenter() {
  const { account } = useAccount();
  const [page, setPage] = useState(1);
  const [tab, setTab] = useState('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<'updated' | 'name' | 'price'>('updated');
  const [refreshTick, setRefreshTick] = useState(0);
  const [items, setItems] = useState<BackendProduct[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [categories, setCategories] = useState<SellerCategory[]>([]);
  const [brands, setBrands] = useState<SellerBrand[]>([]);
  const [editorProduct, setEditorProduct] = useState<BackendProduct | null>(null);
  const [duplicateProduct, setDuplicateProduct] = useState<BackendProduct | null>(null);
  const [creating, setCreating] = useState(false);
  const [loadingEditor, setLoadingEditor] = useState(false);
  const [rowBusy, setRowBusy] = useState('');

  useEffect(() => {
    const handle = window.setTimeout(() => { setPage(1); setSearch(searchInput.trim()); }, 300);
    return () => window.clearTimeout(handle);
  }, [searchInput]);
  useEffect(() => {
    let active = true;
    setLoading(true); setLoadError('');
    const filters: NonNullable<Parameters<typeof fetchSellerProducts>[2]> = { ...(search ? { q: search } : {}), sortBy: sort === 'updated' ? 'createdAt' : sort, sortDir: 'desc' };
    if (tab === 'ACTIVE') filters.status = 'ACTIVE';
    if (tab === 'PENDING') filters.status = 'PENDING_APPROVAL';
    if (tab === 'DRAFT') filters.status = 'DRAFT';
    if (tab === 'REJECTED') filters.status = 'REJECTED';
    if (tab === 'CHANGES') filters.reviewState = 'changes_requested';
    if (tab === 'SUSPENDED') filters.reviewState = 'suspended';
    if (tab === 'OUT_OF_STOCK') filters.inventoryStatus = 'out_of_stock';
    fetchSellerProducts(page, 20, filters).then((result) => {
      if (active) { setItems(result.items); setTotal(result.total); setTotalPages(result.totalPages); setLoading(false); }
    }).catch((error: unknown) => {
      if (active) { setLoadError((error as Error).message || 'Could not load your products.'); setLoading(false); }
    });
    return () => { active = false; };
  }, [page, tab, search, sort, refreshTick]);
  useEffect(() => {
    let active = true;
    Promise.all([fetchSellerCategories(), fetchSellerBrands()]).then(([categoryItems, brandItems]) => {
      if (active) { setCategories(categoryItems); setBrands(brandItems); }
    }).catch(() => { if (active) { setCategories([]); setBrands([]); } });
    return () => { active = false; };
  }, []);

  const refresh = () => setRefreshTick((value) => value + 1);
  const editProduct = async (id: string) => {
    setLoadingEditor(true);
    try { setEditorProduct(await fetchSellerProduct(id)); }
    catch (error) { toast.error((error as Error).message || 'Could not open product.'); }
    finally { setLoadingEditor(false); }
  };
  const duplicate = async (id: string) => {
    setLoadingEditor(true);
    try { setDuplicateProduct(await fetchSellerProduct(id)); }
    catch (error) { toast.error((error as Error).message || 'Could not duplicate product.'); }
    finally { setLoadingEditor(false); }
  };
  const archive = async (product: BackendProduct) => {
    if (!window.confirm(`Archive “${product.name}”? It will no longer be available to buyers.`)) return;
    setRowBusy(product.id);
    try { await archiveSellerProduct(product.id); toast.success('Product archived.'); refresh(); }
    catch (error) { toast.error((error as Error).message || 'Could not archive product.'); }
    finally { setRowBusy(''); }
  };

  if (editorProduct || duplicateProduct || creating) return <SellerProductEditor
    key={editorProduct?.id ?? `copy-${duplicateProduct?.id}`}
    {...(editorProduct ? { product: editorProduct } : {})} {...(duplicateProduct ? { copyFrom: duplicateProduct } : {})}
    categories={categories} brands={brands} sellerCountry={account?.country ?? ''}
    onClose={() => { setEditorProduct(null); setDuplicateProduct(null); setCreating(false); }} onSaved={() => { refresh(); }}
  />;
  if (loadingEditor) return <div className="grid min-h-72 place-items-center text-sm text-stone-500"><LoaderCircle className="mr-2 inline size-4 animate-spin" />Loading product…</div>;

  const tabs: Array<[string, string]> = [['ALL', 'All'], ['ACTIVE', 'Active'], ['PENDING', 'Pending Review'], ['DRAFT', 'Drafts'], ['REJECTED', 'Rejected'], ['CHANGES', 'Changes Requested'], ['OUT_OF_STOCK', 'Out of Stock'], ['SUSPENDED', 'Suspended']];
  return <div className="mx-auto max-w-[1500px]">
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-xs font-medium text-stone-500">Seller Center / Catalog</p><h1 className="mt-1 text-3xl font-semibold tracking-tight text-[#252525]">Products</h1><p className="mt-1 text-sm text-stone-600">Create listings, manage inventory, and follow each product’s review.</p></div>
      <Button onClick={() => { setDuplicateProduct(null); setEditorProduct(null); setCreating(true); }} className="gap-2 bg-[#B89552] text-[#252525] hover:bg-[#a78648]"><Plus className="size-4" /> Add New Product</Button>
    </header>
    <div className="mb-4 flex flex-wrap gap-2 border-b border-stone-200 pb-3">{tabs.map(([id, label]) => <button key={id} onClick={() => { setTab(id); setPage(1); }} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${tab === id ? 'bg-[#252525] text-white' : 'bg-white text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50'}`}>{label}</button>)}</div>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <form className="flex min-w-[240px] flex-1 gap-2" onSubmit={(event) => { event.preventDefault(); setSearch(searchInput.trim()); setPage(1); }}><Input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Search product name or description" aria-label="Search products" className="max-w-md bg-white" /></form>
      <label className="flex items-center gap-2 text-xs font-medium text-stone-600">Sort <select className="h-9 rounded-lg border border-stone-300 bg-white px-2" value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}><option value="updated">Recently updated</option><option value="name">Name</option><option value="price">Wholesale price</option></select></label>
      <span className="text-xs text-stone-500">{total} listing{total === 1 ? '' : 's'}</span>
    </div>
    {loadError && <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{loadError}<Button variant="link" onClick={refresh} className="ml-1 h-auto p-0 text-red-800">Retry</Button></div>}
    {loading ? <div className="rounded-2xl border border-stone-200 bg-white p-12 text-center text-sm text-stone-500">Loading products…</div> : !items.length ? <div className="rounded-2xl border border-stone-200 bg-white p-12 text-center"><Package className="mx-auto size-8 text-stone-400" /><h2 className="mt-3 font-semibold">No products in this view</h2><p className="mt-1 text-sm text-stone-500">Try another status tab or add a product draft.</p></div> : <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
      <div className="overflow-x-auto"><table className="w-full min-w-[880px] text-left text-sm"><thead className="bg-[#FAF8F3] text-xs uppercase tracking-wide text-stone-500"><tr><th className="px-4 py-3">Product</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Wholesale</th><th className="px-4 py-3">Stock</th><th className="px-4 py-3">Updated</th><th className="px-4 py-3">Actions</th></tr></thead><tbody>{items.map((product) => {
        const status = statusLabel(product); const available = (product.inventory?.quantityOnHand ?? 0) - (product.inventory?.quantityReserved ?? 0);
        return <tr key={product.id} className="border-t border-stone-100 align-top"><td className="px-4 py-3"><div className="flex items-center gap-3"><div className="size-12 shrink-0 overflow-hidden rounded-lg bg-stone-100">{product.images?.[0]?.url ? <img src={product.images[0].url} alt="" className="size-full object-cover" /> : <div className="grid size-full place-items-center"><Package className="size-5 text-stone-400" /></div>}</div><div><p className="font-semibold text-[#252525]">{product.name}</p><p className="mt-0.5 max-w-[300px] truncate text-xs text-stone-500">{product.category?.name ?? 'Uncategorized'} · MOQ {product.moq}</p>{status === 'CHANGES_REQUESTED' && product.rejectionReason && <p className="mt-1 max-w-sm text-xs text-red-700">Reviewer: {product.rejectionReason}</p>}</div></div></td><td className="px-4 py-3"><span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold ${statusTone(status)}`}>{status.replaceAll('_', ' ')}</span></td><td className="px-4 py-3 font-medium">{new Intl.NumberFormat('en-US', { style: 'currency', currency: product.priceCurrency }).format(Number(product.wholesalePriceMinorUnits) / 100)}<span className="ml-1 text-xs text-stone-500">{product.priceCurrency}</span></td><td className="px-4 py-3"><span className={available <= 0 ? 'font-semibold text-red-700' : ''}>{available}</span></td><td className="px-4 py-3 text-xs text-stone-500">{new Date(product.updatedAt).toLocaleDateString()}</td><td className="px-4 py-3"><div className="flex flex-wrap gap-1.5"><Button size="sm" variant="outline" onClick={() => editProduct(product.id)} disabled={rowBusy === product.id || status === 'PENDING_REVIEW' || status === 'SUSPENDED'}>Edit</Button><Button size="sm" variant="outline" onClick={() => duplicate(product.id)} disabled={rowBusy === product.id}>Duplicate</Button>{status !== 'SUSPENDED' && status !== 'ARCHIVED' && <Button size="sm" variant="outline" className="text-red-700" onClick={() => archive(product)} disabled={rowBusy === product.id}>{rowBusy === product.id ? 'Working…' : 'Archive'}</Button>}</div></td></tr>;
      })}</tbody></table></div>
      <footer className="flex items-center justify-between border-t border-stone-200 px-4 py-3"><span className="text-xs text-stone-500">Page {page} of {Math.max(totalPages, 1)}</span><div className="flex gap-2"><Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</Button><Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)}>Next</Button></div></footer>
    </div>}
  </div>;
}

function SellerProductEditor({ product, copyFrom, categories, brands, sellerCountry, onClose, onSaved }: { product?: BackendProduct; copyFrom?: BackendProduct; categories: SellerCategory[]; brands: SellerBrand[]; sellerCountry: string; onClose: () => void; onSaved: () => void }) {
  const { account } = useAccount();
  const source = product ?? copyFrom;
  const [form, setForm] = useState<ProductForm>(() => source ? fromProduct(source, sellerCountry) : emptyForm(sellerCountry));
  const [section, setSection] = useState<SectionId>('identity');
  const [images, setImages] = useState<ImageItem[]>(() => product ? (product.images ?? []).map((image) => ({ id: image.id, url: image.url, isPrimary: image.isPrimary })) : []);
  const [savedProduct, setSavedProduct] = useState<BackendProduct | null>(product ?? null);
  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [attributeName, setAttributeName] = useState('');
  const [attributeValue, setAttributeValue] = useState('');
  const objectUrls = useRef<string[]>([]);
  useEffect(() => () => objectUrls.current.forEach((url) => URL.revokeObjectURL(url)), []);

  const set = <K extends keyof ProductForm>(key: K, value: ProductForm[K]) => setForm((current) => ({ ...current, [key]: value }));
  const completion = useMemo(() => {
    const checks = [
      ['Product name', !!form.name.trim()], ['Category', !categories.length || !!form.categoryId], ['Product type', !!form.productType.trim()],
      ['Condition', !!form.condition], ['Description', form.description.trim().length >= 10], ['Product specifications', form.attributes.every((attribute) => !attribute.required || (attribute.name.trim() && attribute.value.trim()))],
      ['Sales pricing', Number(form.wholesalePrice) > 0 && !!form.availability], ['Minimum order quantity', Number(form.moq) >= 1], ['Country of origin', !!form.country.trim()], ['At least one image', images.length > 0],
      ['Shipping arrangement', !!form.shippingArrangement.trim()],
    ] as const;
    const complete = checks.filter(([, done]) => done).length;
    return { checks, complete, total: checks.length, percent: Math.round(complete / checks.length * 100) };
  }, [form, images.length, categories.length]);
  const currentIndex = sections.findIndex(([id]) => id === section);

  const addFiles = (files: FileList | File[]) => {
    const selected = Array.from(files);
    if (!selected.length) return;
    const errors: string[] = [];
    const valid = selected.filter((file) => {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { errors.push(`${file.name}: use JPEG, PNG, or WebP.`); return false; }
      if (!file.size || file.size > 5 * 1024 * 1024) { errors.push(`${file.name}: maximum image size is 5 MB.`); return false; }
      return true;
    });
    const room = Math.max(0, 4 - images.length);
    const accepted = valid.slice(0, room);
    if (valid.length > room) errors.push('A product can have at most 4 images. Remove an image before adding another.');
    setImages([...images, ...accepted.map((file) => { const url = URL.createObjectURL(file); objectUrls.current.push(url); return { file, url, isPrimary: images.length === 0 }; })]);
    setError(errors.join(' '));
  };

  const persist = async (): Promise<BackendProduct> => {
    const missing = [];
    if (form.name.trim().length < 2) missing.push('product name (2 characters minimum)');
    if (form.description.trim().length < 10) missing.push('description (10 characters minimum)');
    if (!Number(form.wholesalePrice) || Number(form.wholesalePrice) <= 0) missing.push('wholesale price');
    if (!Number.isInteger(Number(form.moq)) || Number(form.moq) < 1) missing.push('minimum order quantity');
    if (!form.country.trim()) missing.push('country of origin');
    if (!Number.isInteger(Number(form.leadDays)) || Number(form.leadDays) < 0) missing.push('production lead time');
    if (!Number.isInteger(Number(form.stock)) || Number(form.stock) < 0) missing.push('initial stock');
    if (categories.length && !form.categoryId) missing.push('category');
    if (missing.length) throw new Error(`Complete these required listing fields: ${missing.join(', ')}.`);
    const payload = toInput(form);
    const saved = savedProduct
      ? await updateSellerProduct(savedProduct.id, payload)
      : await createSellerProduct(payload);
    setSavedProduct(saved);
    onSaved();
    const pending = images.filter((image) => image.file);
    for (const [index, image] of pending.entries()) {
      setUploadProgress(`Uploading image ${index + 1} of ${pending.length}…`);
      const uploaded = await uploadSellerProductImage(saved.id, image.file!);
      setImages((current) => current.map((item) => item === image ? { id: uploaded.id, url: uploaded.url, isPrimary: uploaded.isPrimary } : item));
    }
    setUploadProgress('');
    const orderedIds = images.map((image) => image.id).filter((id): id is string => Boolean(id));
    if (orderedIds.length && orderedIds.length === images.length) {
      const ordered = await reorderSellerProductImages(saved.id, orderedIds);
      setImages(ordered.map((image) => ({ id: image.id, url: image.url, isPrimary: image.isPrimary })));
    }
    return saved;
  };
  const saveDraft = async () => {
    setError(''); setSaving(true);
    try { await persist(); toast.success('Draft saved.'); onSaved(); }
    catch (reason) { const message = reason instanceof ApiError ? reason.message : (reason as Error).message || 'Could not save draft.'; setError(message); toast.error(message); }
    finally { setSaving(false); setUploadProgress(''); }
  };
  const submit = async () => {
    if (!account?.emailVerified) { setError('Verify your email before submitting a product for review.'); return; }
    if (account.sellerVerificationStatus !== 'APPROVED') { setError('Your seller business verification must be approved before product submission.'); return; }
    if (!images.length) { setError('Add at least one valid product image before submitting.'); setSection('images'); return; }
    const missingRequired = completion.checks.filter(([, done]) => !done).map(([label]) => label);
    if (missingRequired.length) { setError(`Complete required listing sections before submitting: ${missingRequired.join(', ')}.`); setSection('review'); return; }
    setSaving(true); setError('');
    try {
      const saved = await persist();
      const published = await publishSellerProduct(saved.id);
      setSavedProduct(published); onSaved(); toast.success('Submitted for product review. Seller verification does not automatically approve this product.');
    } catch (reason) { const message = reason instanceof ApiError ? reason.message : (reason as Error).message || 'Could not submit product.'; setError(message); toast.error(message); }
    finally { setSaving(false); setUploadProgress(''); }
  };
  const removeImage = async (image: ImageItem) => {
    if (image.id && savedProduct) {
      try { await removeSellerProductImage(savedProduct.id, image.id); }
      catch (reason) { setError((reason as Error).message || 'Could not remove image.'); return; }
    }
    if (image.file) URL.revokeObjectURL(image.url);
    setImages((current) => current.filter((item) => item !== image).map((item, index) => ({ ...item, isPrimary: index === 0 })));
  };
  const moveImage = async (index: number, direction: -1 | 1) => {
    const next = [...images]; const target = index + direction;
    if (target < 0 || target >= next.length) return;
    const first = next[index]!; const second = next[target]!;
    next[index] = second; next[target] = first;
    const reordered = next.map((item, order) => ({ ...item, isPrimary: order === 0 }));
    setImages(reordered);
    if (savedProduct && reordered.every((item) => item.id)) {
      try { await reorderSellerProductImages(savedProduct.id, reordered.map((item) => item.id!)); }
      catch (reason) { setError((reason as Error).message || 'Could not reorder images.'); }
    }
  };
  const replaceImage = async (target: ImageItem, file?: File) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || !file.size || file.size > 5 * 1024 * 1024) { setError('Replacement must be a JPEG, PNG, or WebP image no larger than 5 MB.'); return; }
    if (target.id && savedProduct) {
      try {
        const replacement = await replaceSellerProductImage(savedProduct.id, target.id, file);
        setImages((current) => current.map((item) => item === target ? { id: replacement.id, url: replacement.url, isPrimary: replacement.isPrimary } : item));
      } catch (reason) { setError((reason as Error).message || 'Could not replace image.'); }
    } else {
      const url = URL.createObjectURL(file); objectUrls.current.push(url); if (target.file) URL.revokeObjectURL(target.url);
      setImages((current) => current.map((item) => item === target ? { file, url, isPrimary: item.isPrimary } : item));
    }
  };

  const previous = () => setSection(sections[Math.max(0, currentIndex - 1)]![0]);
  const next = () => {
    if (section === 'identity' && (!form.name.trim() || !form.productType.trim() || (categories.length > 0 && !form.categoryId))) { setError('Add the product name, product type, and category before continuing.'); return; }
    setError(''); setSection(sections[Math.min(sections.length - 1, currentIndex + 1)]![0]);
  };

  const listingStatus = savedProduct ? statusLabel(savedProduct) : 'UNSAVED DRAFT';
  return <div className="fixed inset-0 z-50 flex flex-col bg-[#f5f4f1] text-[#252525]">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 bg-white px-4 py-3 md:px-7">
      <div className="min-w-52"><p className="text-xs text-stone-500">Seller Center / Products</p><h1 className="text-xl font-semibold">{copyFrom ? 'Duplicate Product' : product ? 'Edit Product' : 'Add New Product'}</h1></div>
      <div className="min-w-52 flex-1 md:max-w-xl"><div className="mb-1 flex items-center justify-between text-xs"><span className="font-semibold">Listing completeness</span><span>{completion.complete}/{completion.total} · {completion.percent}%</span></div><div className="h-2 overflow-hidden rounded-full bg-stone-200"><div className="h-full rounded-full bg-[#B89552] transition-all" style={{ width: `${completion.percent}%` }} /></div></div>
      <div className="flex items-center gap-2"><span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${statusTone(listingStatus)}`}>{listingStatus.replaceAll('_', ' ')}</span><Button variant="ghost" size="icon" onClick={onClose} aria-label="Close editor"><X className="size-5" /></Button></div>
      <div className="flex w-full justify-end gap-2 border-t border-stone-100 pt-3"><Button variant="outline" onClick={saveDraft} disabled={saving}><Save className="mr-1 size-4" />Save Draft</Button><Button variant="outline" onClick={() => { setPreview(true); setSection('review'); }}><Eye className="mr-1 size-4" />Preview</Button><Button onClick={submit} disabled={saving || !account?.emailVerified || account?.sellerVerificationStatus !== 'APPROVED'} className="bg-[#252525] text-white hover:bg-black"><Send className="mr-1 size-4" />Submit for Review</Button></div>
    </header>
    <div className="flex min-h-0 flex-1">
      <aside className="hidden w-64 shrink-0 overflow-y-auto border-r border-stone-200 bg-white p-3 lg:block"><p className="px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-stone-400">Listing sections</p>{sections.map(([id, label], index) => <button key={id} onClick={() => { setSection(id); setPreview(false); }} className={`mb-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm ${section === id ? 'bg-[#f5f1e8] font-semibold text-[#705727]' : 'text-stone-600 hover:bg-stone-50'}`}><span className={`grid size-6 place-items-center rounded-full text-[11px] ${section === id ? 'bg-[#B89552] text-white' : 'bg-stone-100 text-stone-500'}`}>{index + 1}</span>{label}</button>)}<div className="mt-5 rounded-xl bg-stone-50 p-3 text-xs leading-5 text-stone-600"><strong>Drafts can be saved at any time.</strong> Optional attributes, images, and shipping details can be completed later.</div></aside>
      <main className="min-w-0 flex-1 overflow-y-auto p-4 pb-24 md:p-7">
        <div className="mx-auto max-w-4xl">
          {section === 'identity' && <Section title="Product Identity" description="Identify the product clearly. No international barcode is required for artisan listings.">
            <div className="grid gap-4 md:grid-cols-2"><TextField label="Product name *" value={form.name} maxLength={200} onChange={(e) => set('name', e.target.value)} help="Use the name buyers will recognize. 2–200 characters." />
              <SelectField label="Category *" value={form.categoryId} onChange={(value) => set('categoryId', value)}><option value="">{categories.length ? 'Select a category' : 'No category list available'}</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</SelectField>
              <TextField label="Product type *" value={form.productType} onChange={(e) => set('productType', e.target.value)} placeholder="e.g. Handwoven basket" />
              <TextField label="Subcategory" value={form.subcategory} onChange={(e) => set('subcategory', e.target.value)} />
              <SelectField label="Brand / manufacturer" value={form.brandId} onChange={(value) => set('brandId', value)}><option value="">Select an ORIGIN brand (optional)</option>{brands.map((brand) => <option key={brand.id} value={brand.id}>{brand.name}</option>)}</SelectField>
              <TextField label="Manufacturer name" value={form.manufacturer} onChange={(e) => set('manufacturer', e.target.value)} />
              <SelectField label="Condition *" value={form.condition} onChange={(value) => set('condition', value)}><option>New</option><option>Handmade to order</option><option>Refurbished</option></SelectField>
              <TextField label="Seller SKU" value={form.sellerSku} onChange={(e) => set('sellerSku', e.target.value)} help="Optional seller inventory reference." />
              <TextField label="UPC / EAN / GTIN (optional)" value={form.barcode} onChange={(e) => set('barcode', e.target.value)} help="Never required for Ethiopian artisan products." />
              <TextField label="Keywords" value={form.keywords} onChange={(e) => set('keywords', e.target.value)} help="Separate search phrases with commas." />
              <TextField label="Tags" value={form.tags} onChange={(e) => set('tags', e.target.value)} />
            </div>
            <label className="mt-5 flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={form.variationEnabled} onChange={(e) => set('variationEnabled', e.target.checked)} />This product has variations</label>
            {form.variationEnabled && <div className="mt-3 max-w-sm"><SelectField label="Variation theme" value={form.variationTheme} onChange={(value) => set('variationTheme', value)}><option>Color</option><option>Size</option><option>Material</option><option>Style</option></SelectField></div>}
          </Section>}

          {section === 'images' && <Section title="Product Images" description="Add up to four clear product images. The first image is the primary image.">
            <div onDragOver={(event: DragEvent<HTMLDivElement>) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={(event: DragEvent<HTMLDivElement>) => { event.preventDefault(); setDragging(false); addFiles(event.dataTransfer.files); }} className={`rounded-2xl border-2 border-dashed p-7 text-center ${dragging ? 'border-[#B89552] bg-amber-50' : 'border-stone-300 bg-stone-50'}`}>
              <ImagePlus className="mx-auto size-8 text-stone-400" /><p className="mt-2 text-sm font-semibold">Drag images here, or select files</p><p className="mt-1 text-xs text-stone-500">JPEG, PNG, WebP · maximum 5 MB each · {images.length}/4</p><Input type="file" accept="image/jpeg,image/png,image/webp" multiple className="mx-auto mt-4 max-w-sm bg-white" onChange={(event) => { if (event.target.files) addFiles(event.target.files); event.target.value = ''; }} />
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{images.map((image, index) => <article key={image.id ?? image.url} className="overflow-hidden rounded-xl border border-stone-200 bg-white"><div className="relative aspect-square bg-stone-100"><img src={image.url} alt={`Product image ${index + 1}`} className="size-full object-cover" />{index === 0 && <span className="absolute left-2 top-2 rounded-full bg-[#252525] px-2 py-1 text-[10px] font-bold text-white">PRIMARY</span>}</div><div className="flex flex-wrap items-center justify-between gap-1 p-2"><span className="max-w-28 truncate text-xs text-stone-600">{image.file?.name ?? `Image ${index + 1}`}</span><div className="flex gap-1"><Button size="icon" variant="ghost" className="size-7" disabled={index === 0} title="Move earlier" onClick={() => moveImage(index, -1)}><ArrowUp className="size-3.5" /></Button><Button size="icon" variant="ghost" className="size-7" disabled={index === images.length - 1} title="Move later" onClick={() => moveImage(index, 1)}><ArrowDown className="size-3.5" /></Button><label className="grid size-7 cursor-pointer place-items-center rounded-md hover:bg-stone-100" title="Replace image"><input className="hidden" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => { void replaceImage(image, event.target.files?.[0]); event.target.value = ''; }} /><span className="text-xs">↻</span></label><Button size="icon" variant="ghost" className="size-7 text-red-700" title="Remove image" onClick={() => void removeImage(image)}><Trash2 className="size-3.5" /></Button></div></div></article>)}</div>
            {uploadProgress && <p className="mt-3 text-sm text-blue-700">{uploadProgress}</p>}
            <p className="mt-4 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900">At least one valid product image is required for review. Images are stored in ORIGIN storage; they are not saved as database Base64.</p>
          </Section>}

          {section === 'description' && <Section title="Product Description" description="Help buyers understand the product and the craft behind it.">
            <div className="space-y-4"><TextAreaField label="Short description" value={form.shortDescription} onChange={(value) => set('shortDescription', value)} rows={2} maxLength={300} help="A concise summary shown near the product name." /><TextAreaField label="Full description *" value={form.description} onChange={(value) => set('description', value)} rows={8} maxLength={5000} help="At least 10 characters. Plain text is supported; rich text editor is not currently installed." />
              <div><p className="text-sm font-semibold">Highlights (up to 5)</p><div className="mt-2 grid gap-2">{form.highlights.map((highlight, index) => <Input key={index} value={highlight} maxLength={200} placeholder={`Highlight ${index + 1}`} onChange={(event) => set('highlights', form.highlights.map((item, i) => i === index ? event.target.value : item))} />)}</div></div>
              <div className="grid gap-4 md:grid-cols-2"><TextAreaField label="Key benefits" value={form.benefits} onChange={(value) => set('benefits', value)} /><TextAreaField label="Materials" value={form.materials} onChange={(value) => set('materials', value)} /><TextAreaField label="Craftsmanship details" value={form.craftsmanship} onChange={(value) => set('craftsmanship', value)} /><TextAreaField label="Intended use" value={form.intendedUse} onChange={(value) => set('intendedUse', value)} /><TextAreaField label="Production information" value={form.productionInfo} onChange={(value) => set('productionInfo', value)} /></div>
            </div>
          </Section>}

          {section === 'details' && <Section title="Product Details" description="Add category-relevant key/value specifications. Required rules are saved with the listing; sellers can configure each attribute.">
            <div className="mb-4 rounded-xl bg-stone-50 p-3 text-xs text-stone-600">Add only details relevant to this product, such as weave, roast, finish, dimensions, or material grade. ORIGIN does not yet provide centrally managed category-specific attribute templates.</div>
            <div className="space-y-2">{form.attributes.map((attribute, index) => <div key={index} className="grid gap-2 rounded-xl border border-stone-200 p-3 md:grid-cols-[1fr_1fr_auto_auto]"><Input value={attribute.name} placeholder="Attribute name" onChange={(event) => set('attributes', form.attributes.map((item, i) => i === index ? { ...item, name: event.target.value } : item))} /><Input value={attribute.value} placeholder="Value" onChange={(event) => set('attributes', form.attributes.map((item, i) => i === index ? { ...item, value: event.target.value } : item))} /><label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={attribute.required} onChange={(event) => set('attributes', form.attributes.map((item, i) => i === index ? { ...item, required: event.target.checked } : item))} />Required</label><Button variant="ghost" size="icon" onClick={() => set('attributes', form.attributes.filter((_, i) => i !== index))}><Trash2 className="size-4" /></Button></div>)}</div>
            <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_1fr_auto]"><Input value={attributeName} onChange={(event) => setAttributeName(event.target.value)} placeholder="New attribute" /><Input value={attributeValue} onChange={(event) => setAttributeValue(event.target.value)} placeholder="Value" /><Button variant="outline" onClick={() => { if (attributeName.trim() && attributeValue.trim()) { set('attributes', [...form.attributes, { name: attributeName.trim(), value: attributeValue.trim(), required: false }]); setAttributeName(''); setAttributeValue(''); } }}><Plus className="mr-1 size-4" />Add attribute</Button></div>
          </Section>}

          {section === 'variations' && <Section title="Variations" description="Variation rows persist to ORIGIN ProductVariant records. Variation images are stored as listing metadata until the backend supports a direct variant-to-image relation.">
            <SelectField label="Variation theme" value={form.variationTheme} onChange={(value) => set('variationTheme', value)}><option>Color</option><option>Size</option><option>Material</option><option>Style</option></SelectField>
            <div className="mt-4 space-y-3">{form.variants.map((variant, index) => <div key={index} className="rounded-xl border border-stone-200 bg-stone-50 p-3"><div className="mb-3 flex justify-between"><strong className="text-sm">Variation {index + 1}</strong><Button variant="ghost" size="icon" onClick={() => set('variants', form.variants.filter((_, i) => i !== index))}><Trash2 className="size-4" /></Button></div><div className="grid gap-3 md:grid-cols-3"><TextField label="Variation value *" value={variant.name} onChange={(event) => set('variants', form.variants.map((item, i) => i === index ? { ...item, name: event.target.value } : item))} placeholder="e.g. Indigo / Large" /><TextField label="SKU" value={variant.sku} onChange={(event) => set('variants', form.variants.map((item, i) => i === index ? { ...item, sku: event.target.value } : item))} /><TextField label="Wholesale unit price" value={variant.wholesalePrice} onChange={(event) => set('variants', form.variants.map((item, i) => i === index ? { ...item, wholesalePrice: event.target.value } : item))} /><TextField label="Retail price" value={variant.retailPrice} onChange={(event) => set('variants', form.variants.map((item, i) => i === index ? { ...item, retailPrice: event.target.value } : item))} /><TextField label="MOQ" type="number" min="1" value={variant.moq} onChange={(event) => set('variants', form.variants.map((item, i) => i === index ? { ...item, moq: event.target.value } : item))} /><TextField label="Stock quantity" type="number" min="0" value={variant.stockQuantity} onChange={(event) => set('variants', form.variants.map((item, i) => i === index ? { ...item, stockQuantity: event.target.value } : item))} /><SelectField label="Image" value={variant.imageIndex} onChange={(value) => set('variants', form.variants.map((item, i) => i === index ? { ...item, imageIndex: value } : item))}><option value="">No variant image</option>{images.map((image, imageIndex) => <option key={image.id ?? image.url} value={String(imageIndex)}>Image {imageIndex + 1}</option>)}</SelectField><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={variant.isActive} onChange={(event) => set('variants', form.variants.map((item, i) => i === index ? { ...item, isActive: event.target.checked } : item))} />Active</label></div></div>)}
            <Button variant="outline" onClick={() => set('variants', [...form.variants, { name: '', sku: '', wholesalePrice: '', retailPrice: '', stockQuantity: '0', moq: form.moq, imageIndex: '', isActive: true }])}><Plus className="mr-1 size-4" />Add variation</Button></div>
          </Section>}

          {section === 'sales' && <Section title="Sales Information" description="Enter retail and wholesale details. Existing RFQ requests remain handled by ORIGIN’s wholesale service.">
            <div className="grid gap-4 md:grid-cols-2"><SelectField label="Currency" value={form.currency} onChange={(value) => set('currency', value as ProductCurrency)}><option value="USD">USD</option><option value="EUR">EUR</option><option value="GBP">GBP</option><option value="ETB">ETB</option></SelectField>
              <TextField label="Retail price" inputMode="decimal" value={form.retailPrice} onChange={(event) => set('retailPrice', event.target.value)} /><TextField label="Sale price (display only)" value={form.salePrice} onChange={(event) => set('salePrice', event.target.value)} help="The current schema has no sale-price field; this value is retained in listing details, not used for checkout." />
              <TextField label="Wholesale unit price *" inputMode="decimal" value={form.wholesalePrice} onChange={(event) => set('wholesalePrice', event.target.value)} help="The existing product API requires a base wholesale price even when wholesale is toggled off." /><TextField label="Minimum order quantity" type="number" min="1" value={form.moq} onChange={(event) => set('moq', event.target.value)} />
              <TextField label="Inventory quantity" type="number" min="0" value={form.stock} onChange={(event) => set('stock', event.target.value)} /><SelectField label="Availability" value={form.availability} onChange={(value) => set('availability', value)}><option>In Stock</option><option>Out of Stock</option><option>Made to Order</option><option>Pre-order</option></SelectField>
            </div>
            <label className="mt-4 flex items-center gap-2 text-sm"><input type="checkbox" checked={form.wholesaleEnabled} onChange={(event) => set('wholesaleEnabled', event.target.checked)} />Offer wholesale</label>
            {form.wholesaleEnabled && <div className="mt-3 grid gap-3 rounded-xl bg-stone-50 p-4 md:grid-cols-2"><label className="flex gap-2 text-sm"><input type="checkbox" checked={form.sampleAvailable} onChange={(event) => set('sampleAvailable', event.target.checked)} />Samples available</label><label className="flex gap-2 text-sm"><input type="checkbox" checked={form.customization} onChange={(event) => set('customization', event.target.checked)} />Customization available</label><TextField label="Production capacity" value={form.capacity} onChange={(event) => set('capacity', event.target.value)} /><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.quoteOnly} onChange={(event) => set('quoteOnly', event.target.checked)} />Ask buyers to request a quote</label>
              <div className="md:col-span-2"><p className="mb-2 text-sm font-semibold">Suggested quantity tiers</p>{form.tiers.map((tier, index) => <div key={index} className="mb-2 grid gap-2 sm:grid-cols-4"><Input type="number" min="1" aria-label="Tier minimum quantity" value={tier.minimum} onChange={(event) => set('tiers', form.tiers.map((item, i) => i === index ? { ...item, minimum: event.target.value } : item))} placeholder="Min qty" /><Input type="number" min="1" aria-label="Tier maximum quantity" value={tier.maximum} onChange={(event) => set('tiers', form.tiers.map((item, i) => i === index ? { ...item, maximum: event.target.value } : item))} placeholder="Max qty" /><Input aria-label="Tier price" value={tier.price} onChange={(event) => set('tiers', form.tiers.map((item, i) => i === index ? { ...item, price: event.target.value } : item))} placeholder="Unit price" /><label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={tier.rfq} onChange={(event) => set('tiers', form.tiers.map((item, i) => i === index ? { ...item, rfq: event.target.checked } : item))} />RFQ quote</label></div>)}<Button size="sm" variant="outline" onClick={() => set('tiers', [...form.tiers, { minimum: '', maximum: '', price: '', currency: form.currency, rfq: true }])}><Plus className="mr-1 size-3" />Add tier</Button><p className="mt-2 text-xs text-stone-500">Tier data is saved with the product. Buyers continue to submit formal requests through the existing wholesale/RFQ flow.</p></div>
            </div>}
          </Section>}

          {section === 'shipping' && <Section title="Shipping & Packaging" description="Describe realistic dispatch and package details. Delivery arrangements are confirmed with the buyer; no unsupported delivery promises are shown.">
            <div className="grid gap-4 md:grid-cols-2"><TextField label="Dispatch origin" value={form.dispatchOrigin} onChange={(event) => set('dispatchOrigin', event.target.value)} /><TextField label="Product weight (grams)" type="number" min="0" value={form.weightGrams} onChange={(event) => set('weightGrams', event.target.value)} /><TextField label="Package length (cm)" type="number" min="0" value={form.lengthCm} onChange={(event) => set('lengthCm', event.target.value)} /><TextField label="Package width (cm)" type="number" min="0" value={form.widthCm} onChange={(event) => set('widthCm', event.target.value)} /><TextField label="Package height (cm)" type="number" min="0" value={form.heightCm} onChange={(event) => set('heightCm', event.target.value)} /><TextField label="Packaging type" value={form.packaging} onChange={(event) => set('packaging', event.target.value)} /><TextField label="Processing / lead time (days)" type="number" min="0" value={form.leadDays} onChange={(event) => set('leadDays', event.target.value)} /><TextAreaField label="Supported destinations" value={form.destinations} onChange={(value) => set('destinations', value)} rows={2} help="List destinations you can currently serve; ORIGIN has no seller-facing shipping destination policy endpoint." /><TextAreaField label="Shipping arrangement" value={form.shippingArrangement} onChange={(value) => set('shippingArrangement', value)} rows={3} /></div>
          </Section>}

          {section === 'origin' && <Section title="Origin & Compliance" description="Origin claims and seller-entered certifications remain unverified until independently reviewed.">
            <div className="grid gap-4 md:grid-cols-2"><TextField label="Country of origin *" value={form.country} onChange={(event) => set('country', event.target.value)} /><TextField label="Region" value={form.region} onChange={(event) => set('region', event.target.value)} /><TextField label="Production location" value={form.productionLocation} onChange={(event) => set('productionLocation', event.target.value)} /><TextField label="Maker / artisan" value={form.maker} onChange={(event) => set('maker', event.target.value)} /><TextField label="Workshop / cooperative" value={form.workshop} onChange={(event) => set('workshop', event.target.value)} /><TextField label="Production method" value={form.productionMethod} onChange={(event) => set('productionMethod', event.target.value)} /><TextField label="Craft technique" value={form.craftTechnique} onChange={(event) => set('craftTechnique', event.target.value)} /><TextField label="Story title" value={form.storyTitle} onChange={(event) => set('storyTitle', event.target.value)} /><TextAreaField label="Artisan story" value={form.story} onChange={(value) => set('story', value)} rows={5} /><TextAreaField label="Certifications (one name per line)" value={form.certifications} onChange={(value) => set('certifications', value)} help="Seller-submitted certification names display as unverified until approved." /></div>
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-950"><strong>Verification labels stay distinct.</strong> Verified Seller describes account review. Verified Product Origin requires product provenance review. Third-Party Certification means a submitted certificate has been checked. These entries are not automatically verified.</div>
            <p className="mt-3 text-xs text-stone-600">Private identity and business verification documents remain in the separate Business Verification workspace. They are not attached to product photos.</p>
          </Section>}

          {section === 'review' && <Section title="Review & Submit" description="Check the listing before saving, previewing, or submitting.">
            <div className="mb-4 rounded-xl border border-stone-200 bg-stone-50 p-4"><div className="flex items-center justify-between"><h3 className="font-semibold">Completeness</h3><strong>{completion.percent}%</strong></div><ul className="mt-3 grid gap-2 sm:grid-cols-2">{completion.checks.map(([label, done]) => <li key={label} className={`flex items-center gap-2 text-xs ${done ? 'text-emerald-800' : 'text-amber-800'}`}>{done ? <CheckCircle2 className="size-4" /> : <AlertCircle className="size-4" />}{label}{done ? '' : ' · missing'}</li>)}</ul></div>
            {preview ? <ListingPreview form={form} images={images} categories={categories} /> : <div className="rounded-xl border border-stone-200 bg-white p-5"><h3 className="text-lg font-semibold">Ready for review?</h3><p className="mt-2 text-sm leading-6 text-stone-600">Save a draft at any time, preview the listing, or submit it when your email and seller verification are approved. Product approval is separate from seller approval.</p><div className="mt-4 flex flex-wrap gap-2"><Button variant="outline" onClick={() => setPreview(true)}><Eye className="mr-1 size-4" />Preview listing</Button><Button variant="outline" onClick={saveDraft} disabled={saving}><Save className="mr-1 size-4" />Save as draft</Button><Button onClick={submit} disabled={saving || !account?.emailVerified || account?.sellerVerificationStatus !== 'APPROVED'} className="bg-[#252525] text-white"><Send className="mr-1 size-4" />Submit for review</Button></div></div>}
            {savedProduct?.rejectionReason && <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"><strong>Reviewer notes:</strong> {savedProduct.rejectionReason}</div>}
            {!account?.emailVerified && <p className="mt-3 text-xs text-amber-800">Email verification is required before submission.</p>}
            {account?.emailVerified && account.sellerVerificationStatus !== 'APPROVED' && <p className="mt-3 text-xs text-amber-800">Seller identity/business approval is required before product submission.</p>}
          </Section>}
          {error && <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}
        </div>
      </main>
    </div>
    <footer className="flex items-center justify-between gap-2 border-t border-stone-200 bg-white px-4 py-3 md:px-7"><Button variant="outline" disabled={currentIndex === 0} onClick={previous}><ArrowLeft className="mr-1 size-4" />Previous</Button><span className="hidden text-xs text-stone-500 sm:block">Section {currentIndex + 1} of {sections.length}</span><div className="flex gap-2"><Button variant="outline" onClick={saveDraft} disabled={saving}><Save className="mr-1 size-4" />Save Draft</Button>{currentIndex < sections.length - 1 ? <Button onClick={next} className="bg-[#252525] text-white">Continue<ArrowRight className="ml-1 size-4" /></Button> : <Button onClick={submit} disabled={saving || !account?.emailVerified || account?.sellerVerificationStatus !== 'APPROVED'} className="bg-[#252525] text-white"><Send className="mr-1 size-4" />Submit</Button>}</div></footer>
  </div>;
}

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm md:p-7"><div className="mb-5 border-b border-stone-100 pb-4"><h2 className="text-xl font-semibold">{title}</h2><p className="mt-1 text-sm text-stone-500">{description}</p></div>{children}</section>;
}

function ListingPreview({ form, images, categories }: { form: ProductForm; images: ImageItem[]; categories: SellerCategory[] }) {
  return <article className="overflow-hidden rounded-2xl border border-stone-200 bg-white"><div className="grid gap-0 md:grid-cols-2"><div className="aspect-square bg-stone-100">{images[0] ? <img src={images[0].url} alt={form.name} className="size-full object-cover" /> : <div className="grid size-full place-items-center text-sm text-stone-400">No primary image selected</div>}</div><div className="p-5 md:p-7"><p className="text-xs text-stone-500">{categories.find((category) => category.id === form.categoryId)?.name ?? 'Uncategorized'} · {form.country}</p><h3 className="mt-2 text-2xl font-semibold">{form.name || 'Untitled product'}</h3><p className="mt-3 text-sm leading-6 text-stone-600">{form.shortDescription || form.description || 'Add a product description.'}</p><div className="mt-5 space-y-2"><p><strong>Retail:</strong> {form.retailPrice || '—'} {form.currency}</p><p><strong>Wholesale:</strong> {form.wholesalePrice || '—'} {form.currency} · MOQ {form.moq}</p><p><strong>Availability:</strong> {form.availability}</p><p><strong>Lead time:</strong> {form.leadDays} days</p></div><div className="mt-5 flex flex-wrap gap-2"><span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs text-amber-900">Seller-entered origin · unverified</span>{form.certifications.split('\n').filter(Boolean).map((cert) => <span key={cert} className="rounded-full border border-stone-200 px-2.5 py-1 text-xs">{cert} · unverified</span>)}</div></div></div><div className="border-t border-stone-200 p-5"><h4 className="font-semibold">Description</h4><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-stone-600">{form.description}</p>{form.highlights.filter(Boolean).length > 0 && <ul className="mt-3 list-disc pl-5 text-sm">{form.highlights.filter(Boolean).map((item, index) => <li key={index}>{item}</li>)}</ul>}</div></article>;
}
