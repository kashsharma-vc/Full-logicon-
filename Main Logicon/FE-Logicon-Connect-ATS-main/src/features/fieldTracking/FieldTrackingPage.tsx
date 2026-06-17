import { useAuthStore } from '@/features/auth/authStore'

export function FieldTrackingPage() {
  const token = useAuthStore((state) => state.accessToken)

  return (
    <div className="flex h-full w-full flex-col p-6">
      <div className="mb-4">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Field Tracking</h1>
        <p className="text-sm text-slate-500">Manage field operations, daily tracking, and live locations.</p>
      </div>
      <div className="relative min-h-[800px] flex-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <iframe
          src={`http://127.0.0.1:8080/?token=${token}`}
          className="absolute inset-0 h-full w-full border-0"
          title="Field Senses Dashboard"
          allow="geolocation; camera; microphone"
        />
      </div>
    </div>
  )
}
