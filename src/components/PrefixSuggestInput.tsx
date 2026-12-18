import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

export interface SuggestionItem {
  key: string;
  label: string;
  meta?: string;
}

interface PrefixSuggestInputProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  suggestions: SuggestionItem[];
  onSelectSuggestion: (item: SuggestionItem) => void;
  onEnterKey?: () => void;
  placeholder?: string;
  ariaLabel?: string;
  allowClear?: boolean;
}

export const PrefixSuggestInput: React.FC<PrefixSuggestInputProps> = ({
  id,
  value,
  onChange,
  suggestions,
  onSelectSuggestion,
  onEnterKey,
  placeholder,
  ariaLabel,
  allowClear = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const isComposingRef = useRef(false);
  const interactingDropdownRef = useRef(false);
  const blurTimerRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const showDropdown = isOpen && value.trim() !== '' && suggestions.length > 0;

  useEffect(() => {
    return () => {
      if (blurTimerRef.current !== null) {
        window.clearTimeout(blurTimerRef.current);
      }
    };
  }, []);

  const clearBlurTimer = () => {
    if (blurTimerRef.current !== null) {
      window.clearTimeout(blurTimerRef.current);
      blurTimerRef.current = null;
    }
  };

  const handleSelect = (item: SuggestionItem) => {
    clearBlurTimer();
    interactingDropdownRef.current = false;
    onSelectSuggestion(item);
    setIsOpen(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (isComposingRef.current || e.nativeEvent.isComposing) {
      return;
    }

    if (showDropdown && e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
      return;
    }

    if (showDropdown && e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        prev <= 0 ? suggestions.length - 1 : prev - 1
      );
      return;
    }

    if (e.key === 'Escape') {
      setIsOpen(false);
      setActiveIndex(-1);
      return;
    }

    if (e.key === 'Enter') {
      if (showDropdown && activeIndex >= 0 && suggestions[activeIndex]) {
        e.preventDefault();
        handleSelect(suggestions[activeIndex]);
        return;
      }
      if (onEnterKey) {
        e.preventDefault();
        onEnterKey();
      }
    }
  };

  return (
    <div className={`suggest-wrapper ${showDropdown ? 'is-open' : ''}`}>
      <div className="suggest-input-row">
        <input
          ref={inputRef}
          id={id}
          type="text"
          className={`form-input ${allowClear && value ? 'has-clear-btn' : ''}`}
          value={value}
          placeholder={placeholder}
          aria-label={ariaLabel}
          autoComplete="off"
          onFocus={() => {
            clearBlurTimer();
            interactingDropdownRef.current = false;
            setIsOpen(true);
            setActiveIndex(-1);
          }}
          onBlur={() => {
            if (interactingDropdownRef.current) {
              clearBlurTimer();
              blurTimerRef.current = window.setTimeout(() => {
                interactingDropdownRef.current = false;
                setIsOpen(false);
                setActiveIndex(-1);
                blurTimerRef.current = null;
              }, 180);
            } else {
              setIsOpen(false);
              setActiveIndex(-1);
            }
          }}
          onCompositionStart={() => {
            isComposingRef.current = true;
          }}
          onCompositionEnd={() => {
            isComposingRef.current = false;
          }}
          onChange={(e) => {
            onChange(e.target.value);
            setIsOpen(true);
            setActiveIndex(-1);
          }}
          onKeyDown={handleKeyDown}
        />
        {allowClear && value !== '' && (
          <button
            type="button"
            className="input-clear-btn"
            aria-label="入力をクリア"
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onChange('');
              setIsOpen(true);
              inputRef.current?.focus();
            }}
          >
            <X size={16} />
          </button>
        )}
      </div>

      {showDropdown && (
        <ul
          className="suggest-dropdown"
          role="listbox"
          onMouseDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onPointerDown={(e) => {
            e.stopPropagation();
            interactingDropdownRef.current = true;
          }}
        >
          {suggestions.map((item, idx) => (
            <li
              key={item.key}
              role="option"
              aria-selected={idx === activeIndex}
              className={`suggest-option ${idx === activeIndex ? 'is-active' : ''}`}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleSelect(item);
              }}
            >
              <span className="suggest-label">{item.label}</span>
              {item.meta && <span className="suggest-meta">{item.meta}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
