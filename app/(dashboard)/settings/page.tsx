import { requireUser } from "@/lib/auth/session";

export default async function UserSettingsPage() {
  const user = await requireUser();

  return (
    <div className="p-6 space-y-6 max-w-xl">
      <h1 className="text-2xl font-bold text-white">Configuracion de cuenta</h1>

      <div className="p-5 rounded-xl bg-gray-900 border border-gray-800 space-y-3">
        <div>
          <label className="block text-xs text-gray-400 mb-1">Nombre</label>
          <p className="text-sm text-white">{user.name || "Sin nombre"}</p>
        </div>
        <div>
          <label className="block text-xs text-gray-400 mb-1">Email</label>
          <p className="text-sm text-white">{user.email}</p>
        </div>
        <div>
          <label className="block text-xs text-gray-400 mb-1">ID</label>
          <p className="text-xs text-gray-500 font-mono">{user.id}</p>
        </div>
      </div>
    </div>
  );
}
