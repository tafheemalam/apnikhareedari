import { useEffect, useState } from 'react';
import * as sellerService from '../../services/admin/sellerService';
import { useToast } from '../../context/ToastContext';
import { extractErrorMessage } from '../../utils/format';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { Input, Textarea } from '../../components/ui/FormField';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import EmptyState from '../../components/ui/EmptyState';

const EMPTY = { name: '', phone: '', notes: '' };

export default function AdminSellers() {
  const toast = useToast();
  const [sellers, setSellers] = useState(null);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  function load() {
    setLoading(true);
    sellerService.getSellers().then(setSellers).finally(() => setLoading(false));
  }

  useEffect(load, []);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY);
    setModalOpen(true);
  }

  function openEdit(seller) {
    setEditing(seller);
    setForm({ name: seller.name, phone: seller.phone || '', notes: seller.notes || '' });
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await sellerService.updateSeller(editing.id, form);
        toast.success('Seller updated successfully');
      } else {
        await sellerService.createSeller(form);
        toast.success('Seller created successfully');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    try {
      await sellerService.deleteSeller(deleteTarget.id);
      toast.success('Seller deleted successfully');
      setDeleteTarget(null);
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  }

  if (loading && !sellers) return <LoadingSpinner />;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Sellers</h1>
          <p className="mt-1 text-sm text-slate-500">Suppliers you receive products from. Pick one from the list when adding or editing a product.</p>
        </div>
        <Button size="sm" onClick={openCreate}>+ Add Seller</Button>
      </div>

      {!sellers?.length ? (
        <EmptyState title="No sellers yet" message="Add your first seller, then choose it on the product form." />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Notes</th>
                <th className="px-4 py-3">Products</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sellers.map((seller) => (
                <tr key={seller.id}>
                  <td className="px-4 py-3 font-medium text-slate-800">{seller.name}</td>
                  <td className="px-4 py-3 text-slate-500">{seller.phone || '—'}</td>
                  <td className="px-4 py-3 text-slate-500">{seller.notes || '—'}</td>
                  <td className="px-4 py-3 text-slate-500">{seller.products_count}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-3 text-xs font-medium">
                      <button onClick={() => openEdit(seller)} className="text-emerald-700 hover:underline">Edit</button>
                      <button onClick={() => setDeleteTarget(seller)} className="text-red-600 hover:underline">Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={modalOpen} title={editing ? 'Edit Seller' : 'Add Seller'} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit} className="space-y-3">
          <Input label="Seller Name" required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
          <Input label="Phone (optional)" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
          <Textarea label="Notes (optional)" value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
          <Button type="submit" loading={saving} className="w-full">{editing ? 'Update Seller' : 'Create Seller'}</Button>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title={`Delete ${deleteTarget?.name}?`}
        message={
          deleteTarget?.products_count > 0
            ? `${deleteTarget.products_count} product(s) use this seller. They will be kept, but will no longer show a seller.`
            : 'This action cannot be undone.'
        }
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
