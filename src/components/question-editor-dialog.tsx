"use client";

import { useState, useEffect, useRef } from "react";
import type { Question, Course, SchoolClass } from "@/lib/types";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Loader2, ArrowLeft, ArrowRight, Trash2, Save, FileEdit, CheckCircle2, Layers } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const difficultyOptions: ('Kolay' | 'Orta' | 'Zor')[] = ['Kolay', 'Orta', 'Zor'];
const questionTypeOptions: Question['type'][] = ['Çoktan Seçmeli', 'Doğru/Yanlış', 'Boşluk Doldurma'];

type QuestionEditorProps = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  editingState: { question: Question, index: number };
  onSave: (question: Question) => Promise<Question | null>;
  onNavigate: (currentData: Question, direction: 'prev' | 'next') => void;
  onDelete: (questionId: string) => void;
  isSaving: boolean;
  totalQuestions: number;
  curriculum: (Course & { units: { id: string; title: string; topics: { id: string; title: string; }[] }[] })[];
  classes: SchoolClass[];
};

export function QuestionEditorDialog({
  isOpen,
  onOpenChange,
  editingState,
  onSave,
  onNavigate,
  onDelete,
  isSaving,
  totalQuestions,
  curriculum,
  classes
}: QuestionEditorProps) {
  const [editedQuestion, setEditedQuestion] = useState<Question>(editingState.question);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setEditedQuestion(editingState.question);
  }, [editingState.question]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [editedQuestion.text]);

  const handleContextChange = (type: 'class' | 'course' | 'unit' | 'topic', id: string) => {
    const newQuestion = { ...editedQuestion };
    if (type === 'class') {
      newQuestion.classId = id;
      newQuestion.courseId = '';
      newQuestion.unitId = '';
      newQuestion.topicId = '';
      newQuestion.topic = '';
    } else if (type === 'course') {
      newQuestion.courseId = id;
      newQuestion.unitId = '';
      newQuestion.topicId = '';
      newQuestion.topic = '';
    } else if (type === 'unit') {
      newQuestion.unitId = id;
      newQuestion.topicId = '';
      newQuestion.topic = '';
    } else if (type === 'topic') {
      newQuestion.topicId = id;
      const topic = curriculum.flatMap(c => c.units?.flatMap(u => u.topics || []) || []).find(t => t?.id === id);
      newQuestion.topic = topic?.title || '';
    }
    setEditedQuestion(newQuestion);
  };

  const selectedCourse = curriculum.find(c => c.id === editedQuestion.courseId);
  const selectedUnit = selectedCourse?.units.find(u => u.id === editedQuestion.unitId);

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl w-[96vw] h-[90vh] flex flex-col p-0 bg-white border-2 border-slate-200 text-slate-900 shadow-2xl rounded-3xl overflow-hidden">

        {/* Header */}
        <DialogHeader className="px-5 py-4 border-b border-slate-200 bg-slate-50/90 flex flex-row items-center justify-between shrink-0">
          <DialogTitle className="flex items-center gap-3 text-lg sm:text-xl font-headline font-black text-slate-900">
            <div className="p-2 bg-indigo-100 rounded-xl border border-indigo-200 text-indigo-600">
              <FileEdit className="h-5 w-5" />
            </div>
            {editedQuestion.id.startsWith('new-') ? 'Yeni Soru Oluştur' : `Soru #${editingState.index + 1} Düzenle`}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Soru düzenleme ve oluşturma formu
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 bg-[#f8faff]">

          {/* Soru Metni ve Tipi */}
          <div className="bg-white border-2 border-slate-200/90 rounded-2xl p-4 sm:p-5 space-y-5 shadow-2xs">
            <div className="space-y-2">
              <Label htmlFor="question-text" className="text-slate-700 font-extrabold uppercase tracking-wider text-xs">
                Soru Metni
              </Label>
              <Textarea
                ref={textareaRef}
                rows={2}
                id="question-text"
                className="resize-none overflow-hidden text-sm sm:text-base bg-slate-50 border-2 border-slate-200 text-slate-900 focus:border-indigo-400 focus:bg-white min-h-[96px] leading-relaxed p-3.5 rounded-xl font-medium"
                value={editedQuestion.text}
                onChange={(e) => setEditedQuestion({ ...editedQuestion, text: e.target.value })}
                placeholder="Sorunuzu buraya yazın..."
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="question-type" className="text-slate-700 font-extrabold uppercase tracking-wider text-xs">
                  Soru Tipi
                </Label>
                <Select
                  value={editedQuestion.type}
                  onValueChange={(value: Question['type']) => {
                    const newQuestion = { ...editedQuestion, type: value };
                    if (value === 'Doğru/Yanlış') {
                      newQuestion.options = [];
                      newQuestion.correctAnswer = 'Doğru';
                    } else {
                      newQuestion.options = newQuestion.options && newQuestion.options.length === 4 ? newQuestion.options : ['', '', '', ''];
                      if (!newQuestion.options.includes(newQuestion.correctAnswer || '')) {
                        newQuestion.correctAnswer = '';
                      }
                    }
                    setEditedQuestion(newQuestion);
                  }}
                >
                  <SelectTrigger id="question-type" className="bg-white border-2 border-slate-200 text-slate-900 h-11 rounded-xl font-bold">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white border-slate-200 text-slate-900">
                    {questionTypeOptions.map(type => (
                      <SelectItem key={type} value={type} className="font-semibold cursor-pointer">
                        {type}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="difficulty" className="text-slate-700 font-extrabold uppercase tracking-wider text-xs">
                  Zorluk Seviyesi
                </Label>
                <Select
                  value={editedQuestion.difficulty || 'Orta'}
                  onValueChange={(val) => setEditedQuestion({ ...editedQuestion, difficulty: val as Question['difficulty'] })}
                >
                  <SelectTrigger id="difficulty" className="bg-white border-2 border-slate-200 text-slate-900 h-11 rounded-xl font-bold">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white border-slate-200 text-slate-900">
                    {difficultyOptions.map(opt => (
                      <SelectItem
                        key={opt}
                        value={opt}
                        className={cn(
                          "font-extrabold cursor-pointer",
                          opt === 'Kolay' ? "text-emerald-700" : opt === 'Orta' ? "text-amber-700" : "text-rose-700"
                        )}
                      >
                        {opt}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* Cevaplar Bölümü */}
          <Card className="bg-white border-2 border-slate-200/90 shadow-2xs rounded-2xl overflow-hidden">
            <CardHeader className="pb-3 pt-4 px-5 border-b border-slate-100 bg-slate-50/70">
              <CardTitle className="text-sm sm:text-base text-slate-900 font-extrabold flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" /> Cevap Seçenekleri
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 p-4 sm:p-5">
              {(editedQuestion.type === 'Çoktan Seçmeli' || editedQuestion.type === 'Boşluk Doldurma') && (
                <RadioGroup
                  value={editedQuestion.correctAnswer}
                  onValueChange={(val) => setEditedQuestion({ ...editedQuestion, correctAnswer: val })}
                  className="space-y-2.5"
                >
                  {(editedQuestion.options || ['', '', '', '']).map((option, index) => {
                    const isCorrect = editedQuestion.correctAnswer === option && option !== '';
                    const letters = ['A', 'B', 'C', 'D'];
                    return (
                      <div
                        key={index}
                        className={cn(
                          "flex items-center gap-2.5 p-2 pr-3 rounded-xl border-2 transition-colors",
                          isCorrect
                            ? "bg-emerald-50/70 border-emerald-400"
                            : "bg-slate-50/70 border-slate-200 focus-within:border-indigo-400 focus-within:bg-white"
                        )}
                      >
                        <RadioGroupItem
                          value={option}
                          id={`option-${index}`}
                          disabled={!option.trim()}
                          className="border-slate-400 text-emerald-600 ml-1.5"
                        />
                        <span className={cn(
                          "w-6 h-6 rounded-lg text-xs font-black flex items-center justify-center shrink-0",
                          isCorrect ? "bg-emerald-600 text-white" : "bg-slate-200 text-slate-700"
                        )}>
                          {letters[index] || index + 1}
                        </span>
                        <div className="flex-1 min-w-0">
                          <Input
                            value={option}
                            onChange={(e) => {
                              const nextVal = e.target.value;
                              const prevOptions = editedQuestion.options || ['', '', '', ''];
                              const wasCorrect = editedQuestion.correctAnswer === prevOptions[index];
                              const newOptions = [...prevOptions];
                              newOptions[index] = nextVal;
                              setEditedQuestion({
                                ...editedQuestion,
                                options: newOptions,
                                correctAnswer: wasCorrect ? nextVal : editedQuestion.correctAnswer,
                              });
                            }}
                            placeholder={`Seçenek ${letters[index] || index + 1}`}
                            className="bg-transparent border-none text-slate-900 placeholder:text-slate-400 h-9 font-semibold focus-visible:ring-0"
                          />
                        </div>
                        {isCorrect && (
                          <span className="text-[11px] font-black text-emerald-700 bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded-lg shrink-0">
                            Doğru Cevap
                          </span>
                        )}
                      </div>
                    );
                  })}
                </RadioGroup>
              )}

              {editedQuestion.type === 'Doğru/Yanlış' && (
                <div className="space-y-3">
                  <Label className="text-slate-700 font-bold text-xs uppercase tracking-wider">Doğru Cevabı Seçin</Label>
                  <RadioGroup
                    value={editedQuestion.correctAnswer}
                    onValueChange={(val) => setEditedQuestion({ ...editedQuestion, correctAnswer: val })}
                    className="grid grid-cols-2 gap-3 max-w-md"
                  >
                    <label
                      htmlFor="r1"
                      className={cn(
                        "flex items-center space-x-3 p-3.5 rounded-xl border-2 cursor-pointer transition-all",
                        editedQuestion.correctAnswer === 'Doğru'
                          ? "bg-emerald-50 border-emerald-500 text-emerald-900"
                          : "bg-slate-50 border-slate-200 hover:bg-white text-slate-700"
                      )}
                    >
                      <RadioGroupItem value="Doğru" id="r1" className="border-emerald-500 text-emerald-600" />
                      <span className="text-base font-black">Doğru</span>
                    </label>
                    <label
                      htmlFor="r2"
                      className={cn(
                        "flex items-center space-x-3 p-3.5 rounded-xl border-2 cursor-pointer transition-all",
                        editedQuestion.correctAnswer === 'Yanlış'
                          ? "bg-rose-50 border-rose-500 text-rose-900"
                          : "bg-slate-50 border-slate-200 hover:bg-white text-slate-700"
                      )}
                    >
                      <RadioGroupItem value="Yanlış" id="r2" className="border-rose-500 text-rose-600" />
                      <span className="text-base font-black">Yanlış</span>
                    </label>
                  </RadioGroup>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Bağlam Ayarları (Accordion) */}
          <Accordion type="single" collapsible className="w-full">
            <AccordionItem value="item-1" className="border-2 border-slate-200 rounded-2xl bg-white px-4">
              <AccordionTrigger className="hover:no-underline text-slate-700 hover:text-slate-900 py-3.5">
                <span className="flex items-center gap-2 font-extrabold text-sm">
                  <Layers className="h-4 w-4 text-indigo-600" /> İlişkilendirme Ayarları (Sınıf / Ders / Konu)
                </span>
              </AccordionTrigger>
              <AccordionContent className="pt-2 pb-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-slate-500 font-bold uppercase">Sınıf</Label>
                    <Select value={editedQuestion.classId || ''} onValueChange={(val) => handleContextChange('class', val)}>
                      <SelectTrigger className="bg-slate-50 border-2 border-slate-200 text-slate-900 rounded-xl"><SelectValue placeholder="Sınıf Seç" /></SelectTrigger>
                      <SelectContent className="bg-white border-slate-200 text-slate-900">
                        {classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-slate-500 font-bold uppercase">Ders</Label>
                    <Select value={editedQuestion.courseId || ''} onValueChange={(val) => handleContextChange('course', val)} disabled={!editedQuestion.classId}>
                      <SelectTrigger className="bg-slate-50 border-2 border-slate-200 text-slate-900 rounded-xl"><SelectValue placeholder="Ders Seç" /></SelectTrigger>
                      <SelectContent className="bg-white border-slate-200 text-slate-900">
                        {curriculum.filter(c => c.classId === editedQuestion.classId || !c.classId).map(c => <SelectItem key={c.id} value={c.id}>{c.title}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-slate-500 font-bold uppercase">Ünite</Label>
                    <Select value={editedQuestion.unitId || ''} onValueChange={(val) => handleContextChange('unit', val)} disabled={!selectedCourse}>
                      <SelectTrigger className="bg-slate-50 border-2 border-slate-200 text-slate-900 rounded-xl"><SelectValue placeholder="Ünite Seç" /></SelectTrigger>
                      <SelectContent className="bg-white border-slate-200 text-slate-900">
                        {selectedCourse?.units.map(u => <SelectItem key={u.id} value={u.id}>{u.title}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-slate-500 font-bold uppercase">Konu</Label>
                    <Select value={editedQuestion.topicId || ''} onValueChange={(val) => handleContextChange('topic', val)} disabled={!selectedUnit}>
                      <SelectTrigger className="bg-slate-50 border-2 border-slate-200 text-slate-900 rounded-xl"><SelectValue placeholder="Konu Seç" /></SelectTrigger>
                      <SelectContent className="bg-white border-slate-200 text-slate-900">
                        {selectedUnit?.topics?.map(t => <SelectItem key={t.id} value={t.id}>{t.title}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>

        {/* Footer */}
        <DialogFooter className="px-4 sm:px-6 py-3.5 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" size="icon" disabled={editedQuestion.id.startsWith('new-')} className="bg-white border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700 h-9 w-9 rounded-xl">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent className="bg-white border-2 border-slate-200 text-slate-900 rounded-3xl">
                <AlertDialogHeader>
                  <AlertDialogTitle className="text-rose-600 font-black">Soruyu Sil</AlertDialogTitle>
                  <AlertDialogDescription className="text-slate-500 font-medium">
                    Bu soruyu silmek istediğinizden emin misiniz? Bu işlem geri alınamaz.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel className="bg-white border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl font-bold">İptal</AlertDialogCancel>
                  <AlertDialogAction onClick={() => onDelete(editedQuestion.id)} className="bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold">
                    Sil
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>

            {!editedQuestion.id.startsWith('new-') && (
              <>
                <Button variant="outline" size="sm" onClick={() => onNavigate(editedQuestion, 'prev')} disabled={editingState.index <= 0 || isSaving} className="bg-white hover:bg-slate-50 border-slate-200 text-slate-700 hover:text-slate-900 rounded-xl font-bold h-9">
                  <ArrowLeft className="h-4 w-4 sm:mr-1" /> <span className="hidden sm:inline">Önceki</span>
                </Button>
                <Button variant="outline" size="sm" onClick={() => onNavigate(editedQuestion, 'next')} disabled={editingState.index >= totalQuestions - 1 || isSaving} className="bg-white hover:bg-slate-50 border-slate-200 text-slate-700 hover:text-slate-900 rounded-xl font-bold h-9">
                  <span className="hidden sm:inline">Sonraki</span> <ArrowRight className="h-4 w-4 sm:ml-1" />
                </Button>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <Button variant="outline" onClick={() => onOpenChange(false)} className="rounded-xl font-bold bg-white hover:bg-slate-50 border-slate-200 text-slate-700 hover:text-slate-900 h-9">
              İptal
            </Button>
            <Button onClick={() => onSave(editedQuestion)} disabled={isSaving} className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-5 rounded-xl h-9 shadow-sm">
              {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              Kaydet
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
