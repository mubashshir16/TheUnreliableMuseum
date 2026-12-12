export default function AppLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#070B14] px-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="h-8 w-8 animate-spin rounded-full border border-[#22D3EE]/30 border-t-[#22D3EE]" />
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#94A3B8]">
          Entering Chamber...
        </p>
      </div>
    </div>
  );
}
