import React, { useEffect, useState } from 'react';
import { getAuditLogs } from '../../services/adminService';
import { Shield, History } from 'lucide-react';
import toast from 'react-hot-toast';

const AuditLogs = () => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [entityFilter, setEntityFilter] = useState('All');

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const data = await getAuditLogs(page, 20, entityFilter);
      setLogs(data.logs || []);
      setPages(data.pages || 1);
    } catch (error) {
      console.error(error);
      toast.error('Failed to load audit logs');
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchLogs();
  }, [page, entityFilter]);

  const entities = ['All', 'Product', 'Order', 'User', 'Coupon', 'Setting'];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-gray-900 tracking-tight flex items-center gap-2">
          <Shield size={24} className="text-primary" /> Audit Logs
        </h1>
        <p className="text-gray-500 mt-1">Track all administrative and AI assistant actions across the store.</p>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-100 bg-gray-50/50 flex gap-2 overflow-x-auto">
          {entities.map((ent) => (
            <button
              key={ent}
              onClick={() => { setEntityFilter(ent); setPage(1); }}
              className={`px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-colors ${
                entityFilter === ent
                  ? 'bg-gray-900 text-white'
                  : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
              }`}
            >
              {ent}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-100 text-sm text-gray-500 bg-white">
                <th className="py-4 px-6 font-medium">Timestamp</th>
                <th className="py-4 px-6 font-medium">Admin</th>
                <th className="py-4 px-6 font-medium">Action</th>
                <th className="py-4 px-6 font-medium">Entity</th>
                <th className="py-4 px-6 font-medium">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                [...Array(5)].map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="py-4 px-6"><div className="h-4 bg-gray-200 rounded w-32" /></td>
                    <td className="py-4 px-6"><div className="h-4 bg-gray-200 rounded w-28" /></td>
                    <td className="py-4 px-6"><div className="h-6 bg-gray-200 rounded-full w-24" /></td>
                    <td className="py-4 px-6"><div className="h-4 bg-gray-200 rounded w-16" /></td>
                    <td className="py-4 px-6"><div className="h-4 bg-gray-200 rounded w-48" /></td>
                  </tr>
                ))
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan="5" className="py-12 text-center text-gray-500">
                    <History size={48} className="mx-auto text-gray-300 mb-3" />
                    <p className="font-medium">No audit logs found</p>
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log._id} className="hover:bg-gray-50">
                    <td className="py-4 px-6 text-xs text-gray-500 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="py-4 px-6 text-sm font-medium text-gray-900">
                      {log.admin?.name || 'Admin'}
                      <div className="text-xs text-gray-400">{log.admin?.email || ''}</div>
                    </td>
                    <td className="py-4 px-6 text-xs">
                      <span className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 font-bold">
                        {log.action}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-sm text-gray-700 font-medium">{log.entity}</td>
                    <td className="py-4 px-6 text-sm text-gray-600">{log.details || '-'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {pages > 1 && (
          <div className="p-4 border-t border-gray-100 flex justify-between items-center bg-gray-50/50">
            <span className="text-sm text-gray-500">Page {page} of {pages}</span>
            <div className="flex gap-2">
              <button
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-4 py-1.5 rounded-lg border border-gray-200 text-sm font-medium disabled:opacity-50"
              >
                Prev
              </button>
              <button
                disabled={page === pages}
                onClick={() => setPage((p) => p + 1)}
                className="px-4 py-1.5 rounded-lg border border-gray-200 text-sm font-medium disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AuditLogs;
