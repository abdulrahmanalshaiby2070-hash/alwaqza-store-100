import React, { useRef, useState } from 'react';
import { Upload, Link2, Trash2, Star, Loader2, ImagePlus, AlertCircle } from 'lucide-react';
import { SmartImage } from './SmartImage';
import { processAndUploadImage, isValidImageInput } from '../../lib/imageUpload';

interface BaseProps {
  label: string;
  hint?: string;
  folder: 'products' | 'categories' | 'banners' | 'requests' | 'avatars' | 'reviews';
  required?: boolean;
  compact?: boolean;
}

interface SingleImageProps extends BaseProps {
  mode: 'single';
  value: string;
  onChange: (nextValue: string) => void;
}

interface MultiImageProps extends BaseProps {
  mode: 'multiple';
  values: string[];
  onChange: (nextValues: string[]) => void;
  maxImages?: number;
}

type ImageUploaderProps = SingleImageProps | MultiImageProps;

export const ImageUploader: React.FC<ImageUploaderProps> = (props) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg(null);
    setUploading(true);

    try {
      const files = Array.from(fileList);
      if (props.mode === 'single') {
        const result = await processAndUploadImage(files[0], props.folder);
        props.onChange(result.url);
      } else {
        const maxImages = props.maxImages ?? 12;
        const remainingSlots = Math.max(0, maxImages - props.values.length);
        if (remainingSlots === 0) {
          setErrorMsg(`الحد الأقصى المسموح به هو ${maxImages} صورة للمنتج.`);
          return;
        }
        const selected = files.slice(0, remainingSlots);
        const uploadedUrls: string[] = [];
        for (const f of selected) {
          const res = await processAndUploadImage(f, props.folder);
          uploadedUrls.push(res.url);
        }
        props.onChange([...props.values, ...uploadedUrls]);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر معالجة أو رفع الصورة المحددة.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleAddManualUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (!isValidImageInput(trimmed)) {
      setErrorMsg('يرجى إدخال رابط صورة يبدأ بـ https:// أو مسار /uploads/ صحيح.');
      return;
    }
    setErrorMsg(null);
    if (props.mode === 'multiple') {
      const maxImages = props.maxImages ?? 12;
      if (props.values.length >= maxImages) {
        setErrorMsg(`الحد الأقصى المسموح به هو ${maxImages} صورة.`);
        return;
      }
      if (!props.values.includes(trimmed)) {
        props.onChange([...props.values, trimmed]);
      }
      setUrlInput('');
    }
  };

  return (
    <div className="space-y-2.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <label className="font-bold text-gray-800">
          {props.label}
          {props.required && <span className="text-rose-600 mr-1">*</span>}
        </label>
        {props.hint && <span className="text-[11px] text-gray-400">{props.hint}</span>}
      </div>

      {/* Upload Dropzone Button */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple={props.mode === 'multiple'}
          onChange={(e) => handleFilesSelected(e.target.files)}
          className="hidden"
        />

        <button
          type="button"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          className={`inline-flex items-center gap-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-900 border border-rose-200 font-bold cursor-pointer transition-colors disabled:opacity-50 ${
            props.compact ? 'px-3 py-1.5 text-[11px]' : 'px-3.5 py-2.5'
          }`}
        >
          {uploading ? (
            <Loader2 className="w-4 h-4 animate-spin text-rose-800" />
          ) : (
            <Upload className="w-4 h-4 text-rose-800" />
          )}
          <span>
            {uploading
              ? 'جارٍ ضغط ورفع الصورة...'
              : props.mode === 'multiple'
              ? 'رفع صور من الجهاز / الاستوديو'
              : 'رفع صورة من الجهاز / الاستوديو'}
          </span>
        </button>

        {props.mode === 'single' && props.value && (
          <button
            type="button"
            onClick={() => {
              props.onChange('');
              setErrorMsg(null);
            }}
            className="inline-flex items-center gap-1 px-3 py-2.5 rounded-xl bg-gray-100 hover:bg-rose-50 text-gray-600 hover:text-rose-700 font-bold cursor-pointer transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>إزالة</span>
          </button>
        )}
      </div>

      {/* URL Input Row */}
      {props.mode === 'single' ? (
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <input
              type="text"
              value={props.value}
              onChange={(e) => {
                setErrorMsg(null);
                props.onChange(e.target.value);
              }}
              placeholder="أو ألصق رابط الصورة (https://...)"
              className="w-full pr-8 pl-3 py-2 border border-gray-300 rounded-xl bg-white font-mono text-[11px] text-left dir-ltr focus:ring-2 focus:ring-rose-800 focus:outline-hidden"
            />
            <Link2 className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-2.5 pointer-events-none" />
          </div>
          {props.value && (
            <div className="w-11 h-11 rounded-xl overflow-hidden border border-gray-200 bg-gray-50 shrink-0">
              <SmartImage src={props.value} alt="معاينة الصورة" className="w-full h-full object-cover" />
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                value={urlInput}
                onChange={(e) => {
                  setErrorMsg(null);
                  setUrlInput(e.target.value);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddManualUrl();
                  }
                }}
                placeholder="أو ألصق رابط صورة وأضفه للمعرض (https://...)"
                className="w-full pr-8 pl-3 py-2 border border-gray-300 rounded-xl bg-white font-mono text-[11px] text-left dir-ltr focus:ring-2 focus:ring-rose-800 focus:outline-hidden"
              />
              <Link2 className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-2.5 pointer-events-none" />
            </div>
            <button
              type="button"
              onClick={handleAddManualUrl}
              className="px-3 py-2 rounded-xl bg-gray-900 hover:bg-black text-white font-bold cursor-pointer shrink-0 inline-flex items-center gap-1"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>إضافة</span>
            </button>
          </div>

          {props.values.length > 0 && (
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 pt-1">
              {props.values.map((imgUrl, idx) => (
                <div
                  key={`${idx}-${imgUrl.slice(0, 24)}`}
                  className={`relative group rounded-xl overflow-hidden border-2 bg-gray-50 aspect-square ${
                    idx === 0 ? 'border-rose-800 ring-2 ring-rose-100' : 'border-gray-200'
                  }`}
                >
                  <SmartImage
                    src={imgUrl}
                    alt={`صورة ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                  {idx === 0 && (
                    <span className="absolute top-1 right-1 bg-rose-800 text-white text-[9px] font-black px-1.5 py-0.5 rounded-md shadow-xs">
                      رئيسية
                    </span>
                  )}
                  <div className="absolute inset-x-1 bottom-1 flex items-center justify-between gap-1">
                    {idx !== 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const reordered = [
                            imgUrl,
                            ...props.values.filter((_, i) => i !== idx),
                          ];
                          props.onChange(reordered);
                        }}
                        title="تعيين كصورة رئيسية"
                        className="p-1 rounded-lg bg-white/95 text-amber-600 hover:bg-amber-50 shadow-sm cursor-pointer"
                      >
                        <Star className="w-3 h-3 fill-current" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        props.onChange(props.values.filter((_, i) => i !== idx))
                      }
                      title="حذف الصورة"
                      className="p-1 rounded-lg bg-white/95 text-rose-700 hover:bg-rose-50 shadow-sm cursor-pointer mr-auto"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {errorMsg && (
        <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-bold flex items-center gap-1.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
};
