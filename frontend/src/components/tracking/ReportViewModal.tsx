import React, { useState, useEffect } from 'react';
import { GlassModal } from "@/components/ui/GlassModal";
import { Button } from "@/components/ui/button";
import { X, FileText, CheckCircle2, AlertCircle, Download } from "lucide-react";
import { apiClient as api } from '@/services/api';

interface ReportViewModalProps {
  isOpen: boolean;
  onClose: () => void;
  reportData: Record<string, any> | null;
  siteName: string;
}

export function ReportViewModal({ isOpen, onClose, reportData, siteName }: ReportViewModalProps) {
  const [template, setTemplate] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      fetchTemplate();
    }
  }, [isOpen]);

  const fetchTemplate = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const response = await api.get('/field-tracking/form-template/');
      if (response) {
        setTemplate(response);
      } else {
        setErrorMsg("API returned null. Check console for fetch errors.");
      }
    } catch (error: any) {
      console.error("Failed to fetch template:", error);
      setErrorMsg(error.message || "Unknown error occurred");
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <GlassModal isOpen={isOpen} onClose={onClose} size="lg">
      <div className="flex items-center justify-between p-6 border-b border-white/10">
        <div>
          <h2 className="text-xl font-bold font-display flex items-center gap-2">
            <FileText className="w-5 h-5 text-primary" />
            Site Visit Report
          </h2>
          <p className="text-sm text-muted-foreground mt-1">Visit details for {siteName}</p>
        </div>
        <Button variant="ghost" size="icon" onClick={onClose} className="rounded-full hover:bg-white/10">
          <X className="w-5 h-5" />
        </Button>
      </div>

      <div className="p-6 max-h-[70vh] overflow-y-auto">
        {loading ? (
          <p className="text-center py-8">Loading report structure...</p>
        ) : errorMsg ? (
          <div className="flex flex-col items-center justify-center py-8 text-red-500">
            <AlertCircle className="w-8 h-8 mb-2" />
            <p>Error: {errorMsg}</p>
          </div>
        ) : !template ? (
          <div className="flex flex-col items-center justify-center py-8 text-red-500">
            <AlertCircle className="w-8 h-8 mb-2" />
            <p>Failed to load form template.</p>
          </div>
        ) : !reportData || Object.keys(reportData).length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
            <FileText className="w-12 h-12 mb-4 opacity-20" />
            <p className="text-lg font-medium">No Report Submitted</p>
            <p className="text-sm">The employee did not submit a site visit report for this check-in.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {template.schema.map((field: any, index: number) => {
              const value = reportData[field.id];
              return (
                <div key={field.id} className="p-4 bg-muted/30 rounded-xl border border-white/5">
                  <p className="text-sm font-semibold text-slate-700 mb-2">
                    {index + 1}. {field.label}
                  </p>
                  {value ? (
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-success mt-0.5 shrink-0" />
                      <p className="text-sm font-medium">{value}</p>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground italic">No answer provided</p>
                  )}
                </div>
              );
            })}
            
            {reportData._attachmentUrl && (
              <div className="p-4 bg-primary/5 rounded-xl border border-primary/20">
                <p className="text-sm font-semibold text-slate-700 mb-2">Attached Document</p>
                <Button variant="default" className="gap-2" onClick={() => window.open(reportData._attachmentUrl, '_blank')}>
                  <Download className="w-4 h-4" />
                  Download Document
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
      
      <div className="p-6 border-t border-white/10 bg-muted/10 flex justify-end">
        <Button onClick={onClose}>Close</Button>
      </div>
    </GlassModal>
  );
}
