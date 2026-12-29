// components/restaurant/GoogleMapsBatchImport.tsx
"use client";

import { TooltipFast } from "@/components/ui/Tooltip";
import React, { useState, useCallback } from "react";
import { extractBatch, parseUrlInput, BatchExtractionResult, ExtractionProgress } from "@/utils/googleMapsBatchExtractor";
import Modal from "@/components/ui/Modal";
import { BatchImportProgress } from "./BatchImportProgress";
import { BatchExtractionProgress } from "./BatchExtractionProgress";
import ToviSpinner from '@/components/loading/ToviSpinner';
import Icon from '@/components/ui/icons/Icon';
import { useAfterWrite } from '@/hooks/data/useAfterWrite';
import { useLanguage } from '@/contexts/LanguageContext';

interface GoogleMapsBatchImportProps {
  isOpen: boolean;
  onClose: () => void;
  onImportComplete: (count: number) => void;
}

type InputTab = "urls" | "csv" | "json";

export default function GoogleMapsBatchImport({
  isOpen,
  onClose,
  onImportComplete }: GoogleMapsBatchImportProps) {
  const afterWrite = useAfterWrite();
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<InputTab>("urls");
  const [rawInput, setRawInput] = useState("");
  const [fileContent, setFileContent] = useState("");
  const [loading, setLoading] = useState(false);
  const [extractionProgress, setExtractionProgress] = useState<ExtractionProgress | null>(null);
  const [extractResults, setExtractResults] = useState<BatchExtractionResult[] | null>(null);
  // ponytail: source_urls que ja existem na app (deteccao na fase de extracao)
  const [duplicateUrls, setDuplicateUrls] = useState<Set<string>>(new Set());
  // ponytail: source_urls que o user removeu da importacao (nao sao restaurantes / nao interessam)
  const [removedUrls, setRemovedUrls] = useState<Set<string>>(new Set());
  const [showPostImportPrompt, setShowPostImportPrompt] = useState(false);
  const [importResults, setImportResults] = useState<
    Array<{ name: string; status: "created" | "failed" | "duplicate"; id?: string; error?: string }> | null
  >(null);
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<{ current: number; total: number } | undefined>(undefined);
  const [error, setError] = useState("");

  const handleParse = useCallback(() => {
    setError("");
    setExtractResults(null);
    setImportResults(null);

    let urls: string[];

    if (activeTab === "urls") {
      urls = parseUrlInput(rawInput);
    } else if (activeTab === "csv") {
      urls = parseUrlInput(fileContent);
    } else {
      urls = parseUrlInput(fileContent);
    }

    if (urls.length === 0) {
      setError(t("Nenhuma URL válida encontrada. Cole URLs do Google Maps (uma por linha)."));
      return;
    }

    if (urls.length > 1000) {
      setError(t("Limite de 1000 URLs excedido. Recebidas: {count}.", { count: urls.length }));
      return;
    }

    setLoading(true);
    setDuplicateUrls(new Set());
    extractBatch(urls, setExtractionProgress).then(async (results) => {
      setExtractResults(results);
      setRemovedUrls(new Set());
      // ponytail: marcar duplicados na extracao (o preview via "Pronto" p/ tudo antes)
      try {
        const res = await fetch("/api/restaurants/batch/check", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            restaurants: results
              .filter((r) => r.status === "ready")
              .map((r) => r.data) }) });
        if (res.ok) {
          const d = await res.json();
          const dupSet = new Set<string>();
          (d.duplicateIndexes || []).forEach((i: number) => {
            const it = results.filter((r) => r.status === "ready")[i];
            if (it?.data?.source_url) dupSet.add(it.data.source_url);
          });
          setDuplicateUrls(dupSet);
        }
      } catch {
        // falha de check nao bloqueia a extracao
      }
      setLoading(false);
      setExtractionProgress(null);
    });
  }, [rawInput, fileContent, activeTab, t]);

  const CHUNK_SIZE = 50;

  const handleImport = useCallback(async () => {
    if (!extractResults) return;

    const readyUrls = extractResults
      .filter((r) => r.status === "ready")
      .map((r) => r.data)
      .filter((data) => !duplicateUrls.has(data.source_url || "") && !removedUrls.has(data.source_url || ""));

    if (readyUrls.length === 0) {
      setError(t("Nenhum restaurante pronto para importar."));
      return;
    }

    setImporting(true);
    setImportResults(null);
    setImportProgress({ current: 0, total: readyUrls.length });

    // ponytail: one POST = one big response -> no progress. Chunk client-side
    // to surface a loading bar; same endpoint, results accumulate.
    const allResults: Array<{ name: string; status: "created" | "failed" | "duplicate"; id?: string; error?: string }> = [];
    let written = false;

    try {
      for (let i = 0; i < readyUrls.length; i += CHUNK_SIZE) {
        const chunk = readyUrls.slice(i, i + CHUNK_SIZE);
        const res = await fetch("/api/restaurants/batch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ restaurants: chunk }) });

        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error || t("Erro ao importar"));
        }

        written = true;
        const data = await res.json();
        allResults.push(...(data.results || []));
        setImportProgress({ current: Math.min(i + CHUNK_SIZE, readyUrls.length), total: readyUrls.length });
      }

      setImportResults(allResults);
      setShowPostImportPrompt(true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t("Erro desconhecido");
      setError(t("Erro ao importar: {msg}", { msg }));
    } finally {
      if (written) void afterWrite('restaurant');
      setImporting(false);
      setImportProgress(undefined);
    }
  }, [extractResults, duplicateUrls, removedUrls, afterWrite, t]);

  const toggleRemoved = useCallback((url: string) => {
    setRemovedUrls((prev) => {
      const next = new Set(prev);
      if (next.has(url)) next.delete(url);
      else next.add(url);
      return next;
    });
  }, []);

  const handleReset = () => {
    setRawInput("");
    setFileContent("");
    setExtractResults(null);
    setImportResults(null);
    setDuplicateUrls(new Set());
    setRemovedUrls(new Set());
    setError("");
    setLoading(false);
    setImporting(false);
    setImportProgress(undefined);
    setExtractionProgress(null);
  };

  const readyCount = ((extractResults?.filter((r) => r.status === "ready").length ?? 0) - duplicateUrls.size - removedUrls.size);
  const errorCount = extractResults?.filter((r) => r.status === "error").length ?? 0;

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="xl" className="!max-w-3xl" ariaLabel={t("Importar restaurantes do Google Maps")}>
      {/* Header */}
      <div className="flex justify-between items-center p-4 sm:p-6 border-b border-white/[0.08]">
        <div className="flex items-center gap-3">
          <Icon name="pin" className="h-5 w-5 text-[var(--primary)]" />
          <h2 className="text-lg font-semibold text-white/80">
            {t("Importar lista do Google Maps")}
          </h2>
          <div className="relative group">
            <button
              type="button"
              className="w-5 h-5 rounded-full bg-white/[0.06] text-white/40 hover:text-white/80 hover:bg-white/[0.1] flex items-center justify-center text-xs font-bold transition-colors"
              aria-label={t("Ajuda")}
            >
              ?
            </button>
            <div className="absolute right-0 top-full mt-2 w-72 p-3 bg-[var(--card-bg)] border border-white/[0.08] rounded-xl shadow-xl z-50 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 text-xs text-white/60 leading-relaxed">
              <p className="font-medium text-white/80 mb-2">{t("Como usar")}</p>
              <ul className="space-y-1 list-disc list-inside">
                <li>{t("Cole URLs do Google Maps, uma por linha")}</li>
                <li>{t("Ou faça upload de um ficheiro CSV/JSON")}</li>
                <li>{t("Limite de 1000 URLs por importação")}</li>
                <li>{t("Shortlinks (goo.gl) são resolvidos automaticamente")}</li>
                <li>{t("Coordenadas são obtidas via Nominatim (1 req/s)")}</li>
                <li>{t("Duplicados são detetados e marcados")}</li>
              </ul>
            </div>
          </div>
        </div>
        <TooltipFast content={t("Fechar")}>
<button
          onClick={onClose}
          className="text-white/40 hover:text-white/60 p-1 rounded-md hover:bg-white/[0.04] transition-colors"
          aria-label={t("Fechar")}
        >
          <Icon name="fechar" className="h-5 w-5" />
        </button>
</TooltipFast>
      </div>

      {/* Content */}
      <div className="p-4 sm:p-6">
        {/* Input Tab Switcher */}
        <div className="flex gap-2 mb-4">
          {(["urls", "csv", "json"] as InputTab[]).map((tab) => (
            <button
              key={tab}
              onClick={() => {
                setActiveTab(tab);
                setExtractResults(null);
                setImportResults(null);
                setError("");
              }}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                activeTab === tab
                  ? "bg-[var(--primary)] text-black"
                  : "bg-white/[0.04] text-white/50 hover:text-white/80"
              }`}
            >
              {tab === "urls" && (
                <>
                  <Icon name="documento" className="h-4 w-4 inline mr-1.5" />
                  {t("URLs")}
                </>
              )}
              {tab === "csv" && (
                <>
                  <Icon name="carregar" className="h-4 w-4 inline mr-1.5" />
                  {t("CSV")}
                </>
              )}
              {tab === "json" && (
                <>
                  <Icon name="codigo" className="h-4 w-4 inline mr-1.5" />
                  {t("JSON")}
                </>
              )}
            </button>
          ))}
        </div>

        {/* Input Area */}
        {activeTab === "urls" ? (
          <textarea
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            placeholder={t("Cole URLs do Google Maps, uma por linha\nEx: https://www.google.com/maps/place/Restaurante/@41.15,-8.62")}
            className="w-full h-40 bg-white/[0.03] border border-white/[0.06] rounded-xl p-4 text-sm text-white/80 placeholder-white/30 focus:outline-none focus:border-[var(--primary)] transition-colors resize-none"
          />
        ) : (
          <div className="space-y-3">
            <label className="block text-sm text-white/50">
              {activeTab === "csv"
                ? t("Upload de ficheiro CSV (coluna com URLs)")
                : t("Upload de ficheiro JSON (array de URLs)")}
            </label>
            <input
              type="file"
              accept={activeTab === "csv" ? ".csv" : ".json"}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = (ev) => {
                  setFileContent(ev.target?.result as string);
                };
                reader.readAsText(file);
              }}
              className="block w-full text-sm text-white/50 file:mr-4 file:py-2 file:px-4 file:rounded-full file:bg-[var(--primary)] file:text-black file:text-sm file:font-medium file:hover:bg-[var(--primary-hover)]"
            />
            {fileContent && (
              <pre className="bg-white/[0.03] rounded-xl p-3 text-xs text-white/40 max-h-32 overflow-auto">
                {fileContent.slice(0, 500)}
                {fileContent.length > 500 ? "..." : ""}
              </pre>
            )}
          </div>
        )}

        {error && (
          <div className="mt-3 p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm">
            {error}
          </div>
        )}

        {/* Extraction Progress Bar */}
        {loading && extractionProgress?.phase === "geocode" && (
          <BatchExtractionProgress
            current={extractionProgress.current}
            total={extractionProgress.total}
          />
        )}

        {/* Extract Button */}
        {!extractResults && !importResults && (
          <button
            onClick={handleParse}
            disabled={loading || (!rawInput && !fileContent)}
            className="mt-4 px-6 py-2.5 bg-[var(--primary)] text-black rounded-full font-medium text-sm hover:bg-[var(--primary-hover)] transition-colors disabled:opacity-40"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <ToviSpinner className="h-4 w-4" />
                {t("A extrair...")}
              </span>
            ) : (
              t("Extrair dados")
            )}
          </button>
        )}

        {/* Extraction Results */}
        {extractResults && !importResults && (
          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-white/50">
                {readyCount} {t("pronto(s) para importar")}
                {duplicateUrls.size > 0 && t(" · {count} já existente(s) na app", { count: duplicateUrls.size })}
                {errorCount > 0 && t(" · {count} com erro", { count: errorCount })}
              </span>
              <div className="flex gap-2">
                <button
                  onClick={handleReset}
                  className="px-4 py-1.5 text-sm text-white/50 hover:text-white/80 transition-colors"
                >
                  {t("Editar")}
                </button>
                <button
                  onClick={handleImport}
                  disabled={importing || readyCount === 0}
                  className="px-6 py-2 bg-[var(--primary)] text-black rounded-full font-medium text-sm hover:bg-[var(--primary-hover)] transition-colors disabled:opacity-40"
                >
                  {t("Importar")} {readyCount} {t("restaurante(s)")}
                </button>
              </div>
            </div>

            {/* Preview table */}
            <div className="bg-white/[0.02] border border-white/[0.04] rounded-xl overflow-auto max-h-64">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/[0.06]">
                    <th className="text-left px-4 py-2 text-white/40 font-medium">{t("Nome")}</th>
                    <th className="text-left px-4 py-2 text-white/40 font-medium">{t("Endereço")}</th>
                    <th className="text-left px-4 py-2 text-white/40 font-medium">{t("Coords")}</th>
                    <th className="text-left px-4 py-2 text-white/40 font-medium">{t("Status")}</th>
                    <th className="text-left px-4 py-2 text-white/40 font-medium"></th>
                  </tr>
                </thead>
                <tbody>
                  {extractResults.map((result, idx) => (
                    <tr
                      key={idx}
                      className={`border-b border-white/[0.03] hover:bg-white/[0.02] ${
                        result.data.source_url && removedUrls.has(result.data.source_url) ? "opacity-40" : ""
                      }`}
                    >
                      <td className="px-4 py-2 max-w-[200px] truncate">
                        {result.data.source_url ? (
                          <a
                            href={result.data.source_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-white/80 hover:text-[var(--primary)] hover:underline"
                          >
                            {result.data.name || result.data.address || "—"}
                          </a>
                        ) : (
                          <span className="text-white/80">
                            {result.data.name || result.data.address || "—"}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2 text-white/40 max-w-[200px] truncate">
                        {result.data.address || result.data.location || "—"}
                      </td>
                      <td className="px-4 py-2 text-white/40">
                        {result.data.latitude
                          ? `${result.data.latitude.toFixed(4)}, ${result.data.longitude?.toFixed(4)}`
                          : "—"}
                      </td>
                      <td className="px-4 py-2">
                        {result.status === "ready" && result.data.source_url && (
                          <button
                            type="button"
                            onClick={() => toggleRemoved(result.data.source_url!)}
                            className="px-2 py-1 rounded-lg text-xs font-medium border transition-colors disabled:opacity-40"
                            style={
                              removedUrls.has(result.data.source_url!)
                                ? { background: "rgba(239,68,68,0.15)", color: "#fca5a5", borderColor: "rgba(239,68,68,0.3)" }
                                : {}
                            }
                          >
                            {removedUrls.has(result.data.source_url!)
                              ? t("Repor")
                              : t("Remover")}
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-2">
                        {result.status === "ready" && result.data.source_url && duplicateUrls.has(result.data.source_url) ? (
                          <span className="text-amber-400 flex items-center gap-1">
                            <Icon name="alerta-circulo" className="h-3 w-3" /> {t("Já existe na app")}
                          </span>
                        ) : result.status === "ready" ? (
                          <span className="text-emerald-400 flex items-center gap-1">
                            <Icon name="ok-circulo" className="h-3 w-3" /> {t("Pronto")}
                          </span>
                        ) : (
                          <span className="text-red-400 flex items-center gap-1">
                            <Icon name="alerta-circulo" className="h-3 w-3" /> {t("Erro")}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Import Progress */}
        {importing && (
          <div className="mt-4">
            <BatchImportProgress results={null} importing progress={importProgress} />
          </div>
        )}

        {/* Import Results */}
        {importResults && (
          <div className="mt-4">
            <BatchImportProgress
              results={importResults}
              importing={false}
            />
          </div>
        )}

        {/* Post-import prompt */}
        {showPostImportPrompt && (
          <div className="mt-4 p-4 bg-white/[0.03] border border-white/[0.08] rounded-xl">
            <p className="text-sm text-white/70 mb-3">
              {t("Importação concluída! Escolha um restaurante para editar:")}
            </p>
            <div className="space-y-2 max-h-48 overflow-auto mb-3">
              {(importResults ?? []).map((result, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between bg-white/[0.02] border border-white/[0.04] rounded-lg px-3 py-2"
                >
                  <span className="text-sm text-white/70 truncate max-w-[200px]">
                    {result.name}
                  </span>
                  {result.status === "created" && result.id ? (
                    <a
                      href={`/restaurants/${result.id}/edit`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1 bg-emerald-500/20 text-emerald-400 rounded-full text-xs font-medium no-underline hover:bg-emerald-500/30"
                    >
                      {t("Abrir para editar")}
                    </a>
                  ) : (
                    <span className="text-xs text-red-400">{t("Falhou")}</span>
                  )}
                </div>
              ))}
            </div>
            <div className="flex justify-end">
              <button
                onClick={() => {
                  setShowPostImportPrompt(false);
                  onImportComplete(
                    importResults?.filter((r) => r.status === "created").length ?? 0
                  );
                }}
                className="px-5 py-2 bg-white/[0.06] border border-white/[0.08] rounded-full text-sm text-white/70 hover:text-white/90 hover:bg-white/[0.1] transition-colors"
              >
                {t("Finalizar")}
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
