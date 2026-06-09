import React, { useState, useEffect, useMemo } from 'react';
import { GlassModal } from "@/components/ui/GlassModal";
import { Button } from "@/components/ui/button";
import { X, FileText, CheckCircle2, AlertCircle, Download } from "lucide-react";
import { apiClient as api } from '@/services/api';

interface ReportViewModalProps {
  isOpen: boolean;
  onClose: () => void;
  reportData: Record<string, any> | null;
  siteName: string;
  attachmentUrl?: string | null;
}

export function ReportViewModal({ isOpen, onClose, reportData, siteName, attachmentUrl }: ReportViewModalProps) {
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

  const parsedReportData = useMemo(() => {
    if (!reportData) return null;
    
    let finalData = reportData;
    if (typeof reportData === 'string') {
      try {
        finalData = JSON.parse(reportData);
      } catch (e) {
        console.error("Failed to parse reportData string:", e);
        return {};
      }
    }

    // Safely extract if app developer nested the answers inside a 'data' string or object
    if (finalData && finalData.data) {
      if (typeof finalData.data === 'string') {
        try {
          const innerData = JSON.parse(finalData.data);
          finalData = { ...finalData, ...innerData };
        } catch(e) {}
      } else if (typeof finalData.data === 'object') {
        finalData = { ...finalData, ...finalData.data };
      }
    }

    return finalData;
  }, [reportData]);

  if (!isOpen) return null;

  return (
    <GlassModal
      isOpen={isOpen}
      onClose={onClose}
      title="Site Visit Report"
      subtitle={`Visit details for ${siteName}`}
      size="lg"
      footerContent={<Button onClick={onClose}>Close</Button>}
    >
      <div className="p-2">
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
        ) : (!parsedReportData || Object.keys(parsedReportData).length === 0) ? (
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
            <FileText className="w-12 h-12 mb-4 opacity-20" />
            <p className="text-lg font-medium">No Form Data Submitted</p>
            <p className="text-sm">The employee checked in but did not submit a site visit form.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {template?.schema?.map((field: any, index: number) => {
              let value = parsedReportData ? parsedReportData[field.id] : null;
              let comment = parsedReportData[`${field.id}_comment`];
              const photo = parsedReportData[`${field.id}_photo`] || parsedReportData[`photo_${field.id}`];
              
              // App developer sent { answer: "...", comment: "..." } inside the field key
              if (value && typeof value === 'object' && value.answer !== undefined) {
                comment = value.comment || comment;
                value = value.answer;
              }
              
              return (
                <div key={field.id} className="p-4 bg-muted/30 rounded-xl border border-white/5 space-y-4">
                  <div>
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
                  
                  {photo && (
                    <div className="pt-3 border-t border-white/10">
                      <p className="text-xs font-semibold text-slate-500 mb-2">Photo Proof</p>
                      <div className="rounded-lg overflow-hidden border border-border max-w-xs">
                        <img src={photo} alt={`${field.label} Proof`} className="w-full h-auto object-cover" />
                      </div>
                    </div>
                  )}
                  
                  {comment && (
                    <div className="pt-3 border-t border-white/10">
                      <p className="text-xs font-semibold text-slate-500 mb-1">Comment / Remarks</p>
                      <p className="text-sm text-slate-700 bg-white/50 p-3 rounded-lg border border-border">{comment}</p>
                    </div>
                  )}
                </div>
              );
            })}

          </div>
        )}
      </div>
    </GlassModal>
  );
}
