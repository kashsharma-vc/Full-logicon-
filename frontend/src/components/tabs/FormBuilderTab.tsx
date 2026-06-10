import React, { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2, Save, FileText, MoveUp, MoveDown, Eye } from "lucide-react";
import { apiClient as api } from '@/services/api';
import { GlassModal } from "@/components/ui/GlassModal";

interface FormField {
  id: string;
  type: string;
  label: string;
  options?: string[];
  requirePhoto?: boolean;
  requireComment?: boolean;
}

interface FormTemplate {
  id?: number;
  name: string;
  schema: FormField[];
  is_active: boolean;
}

export function FormBuilderTab() {
  const [template, setTemplate] = useState<FormTemplate | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    fetchTemplate();
  }, []);

  const fetchTemplate = async () => {
    try {
      const response = await api.get('/field-tracking/form-template/');
      if (response) {
        setTemplate(response as FormTemplate);
      } else {
        setErrorMsg("API returned null. Check console for fetch errors (CORS, 404, etc).");
      }
    } catch (error: any) {
      console.error("Failed to fetch template:", error);
      setErrorMsg(error.message || "Unknown error occurred");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!template) return;
    setSaving(true);
    try {
      await api.put('/field-tracking/form-template/', template);
      alert("Form template saved successfully.");
    } catch (error) {
      console.error("Failed to save template:", error);
      alert("Failed to save template.");
    } finally {
      setSaving(false);
    }
  };

  const addField = () => {
    if (!template) return;
    const currentSchema = Array.isArray(template.schema) ? template.schema : [];
    const newField: FormField = {
      id: `field_${Date.now()}`,
      type: "text",
      label: "New Field",
      requirePhoto: false,
      requireComment: false,
    };
    setTemplate({
      ...template,
      schema: [newField, ...currentSchema]
    });
  };

  const updateField = (index: number, updates: Partial<FormField>) => {
    if (!template) return;
    const newSchema = [...template.schema];
    newSchema[index] = { ...newSchema[index], ...updates };
    setTemplate({ ...template, schema: newSchema });
  };

  const removeField = (index: number) => {
    if (!template) return;
    const newSchema = [...template.schema];
    newSchema.splice(index, 1);
    setTemplate({ ...template, schema: newSchema });
  };

  const moveField = (index: number, direction: 'up' | 'down') => {
    if (!template) return;
    const newSchema = [...template.schema];
    if (direction === 'up' && index > 0) {
      const temp = newSchema[index - 1];
      newSchema[index - 1] = newSchema[index];
      newSchema[index] = temp;
    } else if (direction === 'down' && index < newSchema.length - 1) {
      const temp = newSchema[index + 1];
      newSchema[index + 1] = newSchema[index];
      newSchema[index] = temp;
    }
    setTemplate({ ...template, schema: newSchema });
  };

  if (loading) return <div>Loading Form Builder...</div>;
  if (errorMsg) return <div className="text-red-500 p-4 font-bold border border-red-500 rounded-lg">Error: {errorMsg}</div>;
  if (!template) return <div>Error loading template.</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-xl font-bold font-display">Site Visit Report Builder</h3>
          <p className="text-sm text-muted-foreground">Customize the fields employees fill out when checking into a site.</p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={() => setPreviewOpen(true)} className="gap-2">
            <Eye className="w-4 h-4" />
            Preview
          </Button>
          <Button onClick={handleSave} disabled={saving} className="gap-2">
            <Save className="w-4 h-4" />
            {saving ? "Saving..." : "Save Template"}
          </Button>
        </div>
      </div>

      <Card className="glass-card">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-primary" />
              Form Fields
            </CardTitle>
            <Button variant="outline" size="sm" onClick={addField} className="gap-2">
              <Plus className="w-4 h-4" /> Add Field
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {template.schema.map((field, index) => (
            <div key={field.id} className="p-4 border rounded-xl bg-white shadow-sm flex items-start gap-4">
              <div className="flex flex-col gap-1 mt-1">
                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => moveField(index, 'up')} disabled={index === 0}>
                  <MoveUp className="w-4 h-4" />
                </Button>
                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => moveField(index, 'down')} disabled={index === template.schema.length - 1}>
                  <MoveDown className="w-4 h-4" />
                </Button>
              </div>
              
              <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Field Label</Label>
                  <Input 
                    value={field.label} 
                    onChange={(e) => updateField(index, { label: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Field Type</Label>
                  <Select 
                    value={field.type} 
                    onValueChange={(val) => updateField(index, { type: val })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="text">Text Input</SelectItem>
                      <SelectItem value="radio">Radio Buttons</SelectItem>
                      <SelectItem value="photo">Photo Upload</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                {field.type === 'radio' && (
                  <div className="space-y-2 md:col-span-2">
                    <Label>Options (comma separated)</Label>
                    <Input 
                      value={field.options?.join(', ') || ''} 
                      onChange={(e) => updateField(index, { options: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })}
                      placeholder="Yes, No, Maybe"
                    />
                  </div>
                )}
                
                <div className="space-y-4 md:col-span-2 pt-2 border-t mt-2">
                  <div className="flex items-center gap-2">
                    <input 
                      type="checkbox" 
                      id={`req-photo-${field.id}`}
                      checked={field.requirePhoto !== false} 
                      onChange={(e) => updateField(index, { requirePhoto: e.target.checked })}
                      className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary"
                    />
                    <Label htmlFor={`req-photo-${field.id}`} className="cursor-pointer">Require Photo Proof for this question</Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <input 
                      type="checkbox" 
                      id={`req-comment-${field.id}`}
                      checked={field.requireComment !== false} 
                      onChange={(e) => updateField(index, { requireComment: e.target.checked })}
                      className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary"
                    />
                    <Label htmlFor={`req-comment-${field.id}`} className="cursor-pointer">Require Comment/Remarks for this question</Label>
                  </div>
                </div>
              </div>

              <Button variant="ghost" size="icon" className="text-red-500 hover:text-red-600 hover:bg-red-50 mt-6" onClick={() => removeField(index)}>
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          ))}
          {template.schema.length === 0 && (
            <div className="text-center p-8 text-muted-foreground border-2 border-dashed rounded-xl">
              No fields added yet. Click "Add Field" to start building your form.
            </div>
          )}
        </CardContent>
      </Card>

      <GlassModal isOpen={previewOpen} onClose={() => setPreviewOpen(false)} size="lg">
        <div className="p-6 border-b border-white/10 flex items-center justify-between">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Eye className="w-5 h-5 text-primary" />
            Form Preview (Employee View)
          </h2>
        </div>
        <div className="p-6 max-h-[70vh] overflow-y-auto space-y-6">
          {template.schema.map((field, index) => (
            <div key={field.id} className="space-y-3 p-5 bg-muted/30 rounded-xl border border-white/10">
              <Label className="text-base font-semibold">{index + 1}. {field.label}</Label>
              {field.type === 'text' ? (
                <Input placeholder="Employee will enter text here..." disabled className="bg-white/50" />
              ) : field.type === 'photo' ? (
                <div className="w-full border-2 border-dashed border-primary/30 rounded-lg p-6 flex flex-col items-center justify-center text-primary/60 bg-white/50 mt-2">
                  <Plus className="w-6 h-6 mb-2" />
                  <span className="text-sm font-medium">Capture Photo</span>
                </div>
              ) : (
                <div className="space-y-3 mt-3">
                  {field.options?.map((opt, i) => (
                    <div key={i} className="flex items-center gap-3">
                      <div className="w-4 h-4 rounded-full border border-slate-400 bg-white shadow-sm"></div>
                      <span className="text-sm font-medium">{opt}</span>
                    </div>
                  ))}
                </div>
              )}
              
              <div className="mt-4 space-y-3 border-t border-white/10 pt-3">
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground flex items-center gap-1">
                    <Plus className="w-3 h-3" /> {field.requirePhoto !== false ? "Mandatory Photo Proof" : "Photo Proof (Optional)"}
                  </Label>
                  <div className="w-full border-2 border-dashed border-primary/20 rounded-lg p-3 flex flex-col items-center justify-center text-primary/40 bg-white/30">
                    <span className="text-xs font-medium">Upload Image</span>
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">
                    {field.requireComment !== false ? "Mandatory Comment" : "Comment (Optional)"}
                  </Label>
                  <Input placeholder="Enter comment..." disabled className="bg-white/30 h-8 text-xs" />
                </div>
              </div>
            </div>
          ))}
          {template.schema.length === 0 && (
            <p className="text-center text-muted-foreground">Form is empty. Add fields to preview.</p>
          )}

          <div className="space-y-3 p-5 bg-primary/5 rounded-xl border border-primary/20 mt-4">
            <Label className="text-base font-semibold">Attachment (Optional)</Label>
            <p className="text-xs text-muted-foreground mb-2">Employees will see an option here to upload a photo or document.</p>
            <div className="w-full border-2 border-dashed border-primary/30 rounded-lg p-6 flex flex-col items-center justify-center text-primary/60 bg-white/50">
              <Plus className="w-6 h-6 mb-2" />
              <span className="text-sm font-medium">Upload Document</span>
            </div>
          </div>
        </div>
        <div className="p-6 border-t border-white/10 bg-muted/10 flex justify-end">
          <Button onClick={() => setPreviewOpen(false)}>Close Preview</Button>
        </div>
      </GlassModal>
    </div>
  );
}
