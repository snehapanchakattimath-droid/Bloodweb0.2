import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { BloodGroupBadge, StatusBadge } from '../../components/Badges';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { bloodBankService, inventoryService } from '../../services';
import { BLOOD_COMPONENTS, BLOOD_GROUPS } from '../../utils/constants';
import { formatDate, formatDateTime, getApiErrorMessage } from '../../utils/formatters';

export default function AdminInventory() {
  const [inventory, setInventory] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [banks, setBanks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [filters, setFilters] = useState({ bloodGroup: '', componentType: '', stockStatus: '' });

  const [newBatch, setNewBatch] = useState({
    bloodBankId: '',
    bloodGroup: 'O+',
    componentType: 'Packed Red Blood Cells',
    unitsAvailable: 10,
    collectionDate: new Date().toISOString().slice(0, 10),
    expiryDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    batchReferenceId: `BATCH-${Date.now().toString().slice(-6)}`,
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [invRes, txRes, bankRes] = await Promise.all([
        inventoryService.list({
          limit: 50,
          ...(filters.bloodGroup ? { bloodGroup: filters.bloodGroup } : {}),
          ...(filters.componentType ? { componentType: filters.componentType } : {}),
          ...(filters.stockStatus ? { stockStatus: filters.stockStatus } : {}),
        }),
        inventoryService.transactions({ limit: 15 }),
        bloodBankService.list({ limit: 50 }),
      ]);
      setInventory(invRes.inventory || []);
      setTransactions(txRes.transactions || []);
      setBanks(bankRes.bloodBanks || []);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.bloodGroup, filters.componentType, filters.stockStatus]);

  const handleAddBatch = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      await inventoryService.create(newBatch);
      setMsg('Inventory batch added successfully.');
      setNewBatch((prev) => ({
        ...prev,
        batchReferenceId: `BATCH-${Date.now().toString().slice(-6)}`,
      }));
      await loadAll();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleAdjustUnits = async (item, delta) => {
    const nextUnits = Math.max(0, item.unitsAvailable + delta);
    try {
      await inventoryService.update(item._id, {
        unitsAvailable: nextUnits,
        reason: `Admin adjustment (${delta >= 0 ? `+${delta}` : delta})`,
      });
      await loadAll();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleDelete = async (id) => {
    try {
      await inventoryService.remove(id);
      setMsg('Inventory batch removed.');
      await loadAll();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#14213D]">Blood Inventory Management</h2>
        <p className="text-sm text-slate-500">
          Add stock batches, monitor expiry dates, remove expired units, and audit stock movements.
        </p>
      </div>

      {msg && <div className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{msg}</div>}
      {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <form onSubmit={handleAddBatch} className="card space-y-3 p-5">
        <h3 className="text-sm font-bold text-[#14213D]">Add New Stock Batch</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <select
            required
            value={newBatch.bloodBankId}
            onChange={(e) => setNewBatch({ ...newBatch, bloodBankId: e.target.value })}
            className="input-field"
          >
            <option value="">Select Blood Bank *</option>
            {banks.map((b) => (
              <option key={b._id} value={b._id}>
                {b.name} ({b.city})
              </option>
            ))}
          </select>

          <select
            value={newBatch.bloodGroup}
            onChange={(e) => setNewBatch({ ...newBatch, bloodGroup: e.target.value })}
            className="input-field"
          >
            {BLOOD_GROUPS.map((bg) => (
              <option key={bg} value={bg}>
                {bg}
              </option>
            ))}
          </select>

          <select
            value={newBatch.componentType}
            onChange={(e) => setNewBatch({ ...newBatch, componentType: e.target.value })}
            className="input-field"
          >
            {BLOOD_COMPONENTS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <input
            type="number"
            min={1}
            required
            placeholder="Units"
            value={newBatch.unitsAvailable}
            onChange={(e) => setNewBatch({ ...newBatch, unitsAvailable: Number(e.target.value) })}
            className="input-field"
          />

          <input
            type="date"
            required
            value={newBatch.collectionDate}
            onChange={(e) => setNewBatch({ ...newBatch, collectionDate: e.target.value })}
            className="input-field"
            title="Collection Date"
          />

          <input
            type="date"
            required
            value={newBatch.expiryDate}
            onChange={(e) => setNewBatch({ ...newBatch, expiryDate: e.target.value })}
            className="input-field"
            title="Expiry Date"
          />

          <input
            required
            placeholder="Batch Reference ID *"
            value={newBatch.batchReferenceId}
            onChange={(e) => setNewBatch({ ...newBatch, batchReferenceId: e.target.value })}
            className="input-field"
          />

          <button type="submit" className="btn-primary text-xs">
            <Plus className="h-4 w-4" /> Add Stock
          </button>
        </div>
      </form>

      <div className="card grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
        <select
          value={filters.bloodGroup}
          onChange={(e) => setFilters({ ...filters, bloodGroup: e.target.value })}
          className="input-field"
        >
          <option value="">All Blood Groups</option>
          {BLOOD_GROUPS.map((bg) => (
            <option key={bg} value={bg}>
              {bg}
            </option>
          ))}
        </select>
        <select
          value={filters.componentType}
          onChange={(e) => setFilters({ ...filters, componentType: e.target.value })}
          className="input-field"
        >
          <option value="">All Components</option>
          {BLOOD_COMPONENTS.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={filters.stockStatus}
          onChange={(e) => setFilters({ ...filters, stockStatus: e.target.value })}
          className="input-field"
        >
          <option value="">All Stock Statuses</option>
          <option value="available">Available</option>
          <option value="low_stock">Low Stock</option>
          <option value="expired">Expired</option>
          <option value="depleted">Depleted</option>
        </select>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading inventory..." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Batch</th>
                <th className="px-4 py-3">Blood Bank</th>
                <th className="px-4 py-3">Group / Component</th>
                <th className="px-4 py-3">Units</th>
                <th className="px-4 py-3">Expiry</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {inventory.map((item) => (
                <tr key={item._id}>
                  <td className="px-4 py-3 text-xs font-bold text-[#14213D]">{item.batchReferenceId}</td>
                  <td className="px-4 py-3 text-xs">
                    <p className="font-semibold text-[#14213D]">{item.bloodBankId?.name}</p>
                    <p className="text-slate-500">{item.bloodBankId?.city}</p>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <BloodGroupBadge group={item.bloodGroup} size="sm" />
                      <span className="text-xs text-slate-700">{item.componentType}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-bold text-[#14213D]">{item.unitsAvailable}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{formatDate(item.expiryDate)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={item.stockStatus} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleAdjustUnits(item, 1)}
                        className="rounded border border-slate-300 px-2 py-0.5 text-xs font-bold hover:bg-slate-100"
                      >
                        +1
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAdjustUnits(item, -1)}
                        className="rounded border border-slate-300 px-2 py-0.5 text-xs font-bold hover:bg-slate-100"
                      >
                        -1
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item._id)}
                        className="rounded p-1 text-red-600 hover:bg-red-50"
                        title="Remove batch"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="card p-5">
        <h3 className="mb-3 text-sm font-bold text-[#14213D]">Recent Stock Movements</h3>
        <div className="divide-y divide-slate-100 text-xs">
          {transactions.map((tx) => (
            <div key={tx._id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div>
                <span className="font-bold uppercase text-[#14213D]">{tx.transactionType}</span> ·{' '}
                <span>
                  {tx.bloodGroup} {tx.componentType} ({tx.unitsChanged >= 0 ? `+${tx.unitsChanged}` : tx.unitsChanged}u)
                </span>{' '}
                · <span className="text-slate-500">{tx.reason}</span>
              </div>
              <span className="text-slate-400">{formatDateTime(tx.createdAt)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
