import React, { useState, useEffect, useMemo } from 'react';
import { GlassModal } from "@/components/ui/GlassModal";
import { Button } from "@/components/ui/button";
import { X, FileText, CheckCircle2, AlertCircle, Download, MapPin, Calendar, Clock, User } from "lucide-react";
import { apiClient as api } from '@/services/api';

interface ReportViewModalProps {
  isOpen: boolean;
  onClose: () => void;
  reportData: Record<string, any> | null;
  siteName: string;
  attachmentUrl?: string | null;
  reportType?: 'visit' | 'meeting' | 'mom';
  meetingDetails?: any;
}

export function ReportViewModal({ isOpen, onClose, reportData, siteName, attachmentUrl, reportType = 'visit', meetingDetails }: ReportViewModalProps) {
  const [template, setTemplate] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      fetchTemplate();
    }
  }, [isOpen, reportType]);

  const fetchTemplate = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      let endpoint = '';
      if (reportType === 'meeting' || reportType === 'mom') {
        endpoint = '/field-tracking/mom-form-template/';
      } else if (reportType === 'visit') {
        endpoint = '/field-tracking/form-template/';
      } else {
        endpoint = `/field-tracking/admin/form-templates/${reportType}/`;
      }
      
      const data = await api.get(endpoint);
      setTemplate(data);
    } catch (error: any) {
      console.error("Failed to fetch template:", error);
      setErrorMsg(`Fetch error: ${error.response?.data?.detail || error.message || 'Unknown error'}`);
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
      title={(reportType === 'meeting' || reportType === 'mom') ? "Minutes of Meeting (MOM)" : "Site Visit Report"}
      subtitle={(reportType === 'meeting' || reportType === 'mom') ? `Meeting details for ${siteName}` : `Visit details for ${siteName}`}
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
            {(reportType === 'meeting' || reportType === 'mom') && meetingDetails && (
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden mb-6">
                <div className="flex items-start gap-3 p-4 border-b border-slate-100 bg-slate-50/50">
                  <div className="p-2 bg-blue-100 text-blue-600 rounded-lg">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-slate-800">01 Meeting Information</h3>
                    <p className="text-xs text-slate-500">Core meeting context and scheduling details</p>
                  </div>
                </div>
                
                {(() => {
                  const tStart = meetingDetails.rawStartTime || meetingDetails.startTime;
                  const dStart = new Date(tStart);
                  const isValidStart = !isNaN(dStart.getTime());

                  const tEnd = meetingDetails.rawEndTime || meetingDetails.endTime;
                  const dEnd = new Date(tEnd);
                  const isValidEnd = !isNaN(dEnd.getTime());

                  const displayDate = isValidStart ? dStart.toLocaleDateString('en-GB') : new Date().toLocaleDateString('en-GB');
                  const displayStartTime = isValidStart ? dStart.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : (tStart || 'N/A');
                  const displayEndTime = isValidEnd ? dEnd.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : (tEnd || 'N/A');

                  return (
                    <div className="grid grid-cols-2 gap-4 p-5 text-sm">
                      <div>
                        <p className="text-xs text-slate-500 mb-1">Client Name</p>
                        <p className="font-medium text-slate-800 px-3 py-2 bg-slate-50 rounded border border-slate-100">
                          {meetingDetails.clientName || meetingDetails.client_name || 'N/A'}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500 mb-1">Site Name</p>
                        <p className="font-medium text-slate-800 px-3 py-2 bg-slate-50 rounded border border-slate-100">
                          {siteName || 'N/A'}
                        </p>
                      </div>
                      
                      <div>
                        <p className="text-xs text-slate-500 mb-1">Location</p>
                        <p className="font-medium text-slate-800 px-3 py-2 bg-slate-50 rounded border border-slate-100 flex items-center gap-2">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          {meetingDetails.location || 'Location details available in app'}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500 mb-1">Meeting Date</p>
                        <p className="font-medium text-slate-800 px-3 py-2 bg-slate-50 rounded border border-slate-100 flex items-center gap-2">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          {displayDate}
                        </p>
                      </div>
                      
                      <div>
                        <p className="text-xs text-slate-500 mb-1">Start Time</p>
                        <p className="font-medium text-slate-800 px-3 py-2 bg-slate-50 rounded border border-slate-100 flex items-center gap-2">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          {displayStartTime}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500 mb-1">End Time</p>
                        <p className="font-medium text-slate-800 px-3 py-2 bg-slate-50 rounded border border-slate-100 flex items-center gap-2">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          {displayEndTime}
                        </p>
                      </div>
                      
                      <div>
                        <p className="text-xs text-slate-500 mb-1">Meeting Type</p>
                        <p className="font-medium text-slate-800 px-3 py-2 bg-slate-50 rounded border border-slate-100">
                          {meetingDetails.taskType === 'Meeting' ? 'Ad-hoc Meeting' : meetingDetails.taskType || 'Meeting'}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500 mb-1">Prepared By</p>
                        <p className="font-medium text-slate-800 px-3 py-2 bg-slate-50 rounded border border-slate-100 flex items-center gap-2">
                          <User className="w-3.5 h-3.5 text-slate-400" />
                          {meetingDetails.employeeName || sessionStorage.getItem('userName') || 'Employee'}
                        </p>
                      </div>
                      
                      <div className="col-span-2">
                        <p className="text-xs text-slate-500 mb-1">Meeting Status</p>
                        <p className="font-medium text-slate-800 px-3 py-2 bg-slate-50 rounded border border-slate-100 inline-block">
                          {meetingDetails.status || 'Completed'}
                        </p>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {template?.schema?.map((field: any, index: number) => {
              let value = parsedReportData ? parsedReportData[field.id] : null;
              let comment = parsedReportData[`${field.id}_comment`];
              let photo = parsedReportData[`${field.id}_photo`] || parsedReportData[`photo_${field.id}`];
              
              // App developer sent { answer: "...", comment: "..." } inside the field key
              if (value && typeof value === 'object' && value.answer !== undefined) {
                comment = value.comment || comment;
                photo = value.photo || photo;
                value = value.answer;
              }

              const isValidPhoto = photo && typeof photo === 'string' && photo !== 'null' && photo !== 'undefined';

              const getPhotoUrl = (url: string) => {
                if (!url || typeof url !== 'string' || url === 'null' || url === 'undefined') return '';
                if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('blob:') || url.startsWith('data:')) return url;
                const baseUrl = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';
                return url.startsWith('/') ? `${baseUrl}${url}` : `${baseUrl}/${url}`;
              };
              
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
                  
                  {isValidPhoto && (
                    <div className="pt-3 border-t border-white/10">
                      <p className="text-xs font-semibold text-slate-500 mb-2">Photo Proof</p>
                      <div className="rounded-lg overflow-hidden border border-border max-w-xs bg-slate-100 flex items-center justify-center min-h-[100px]">
                        <img 
                          src={getPhotoUrl(photo)} 
                          alt={`${field.label} Proof`} 
                          className="w-full h-auto object-cover"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                            e.currentTarget.parentElement!.innerHTML = '<p class="text-xs text-slate-400 p-4">Image failed to load</p>';
                          }}
                        />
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
