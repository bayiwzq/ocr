import React, { useState, useEffect, useRef } from 'react';
import classNames from 'classnames';
import styles from './index.module.less';

export interface ISelectOption {
  value: string;
  label: string;
}

interface ISearchableSelectProps {
  options: ISelectOption[];
  value: string | null;
  onChange: (value: string | null) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  allowClear?: boolean;
}

export default function SearchableSelect({
  options,
  value,
  onChange,
  placeholder = '请选择...',
  disabled = false,
  className,
  allowClear = true,
}: ISearchableSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filteredOptions, setFilteredOptions] = useState<ISelectOption[]>(options);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // 过滤选项
  useEffect(() => {
    if (searchTerm) {
      const filtered = options.filter(option =>
        option.label.toLowerCase().includes(searchTerm.toLowerCase()) ||
        option.value.toLowerCase().includes(searchTerm.toLowerCase())
      );
      setFilteredOptions(filtered);
      setHighlightedIndex(0);
    } else {
      setFilteredOptions(options);
      setHighlightedIndex(-1);
    }
  }, [searchTerm, options]);

  // 获取选中选项的标签
  const getSelectedLabel = () => {
    if (!value) return '';
    const selected = options.find(option => option.value === value);
    return selected ? selected.label : '';
  };

  // 处理输入变化
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
    if (!isOpen) {
      setIsOpen(true);
    }
  };

  // 处理选项选择
  const handleOptionSelect = (option: ISelectOption) => {
    onChange(option.value);
    setSearchTerm('');
    setIsOpen(false);
    setHighlightedIndex(-1);
  };

  // 处理清除选择
  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange(null);
    setSearchTerm('');
    setIsOpen(false);
  };

  // 处理点击容器
  const handleContainerClick = () => {
    if (disabled) return;
    
    if (!isOpen) {
      setIsOpen(true);
      inputRef.current?.focus();
    }
  };

  // 处理键盘事件
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        if (isOpen) {
          setHighlightedIndex(prev => 
            prev < filteredOptions.length - 1 ? prev + 1 : 0
          );
        } else {
          setIsOpen(true);
        }
        break;
      
      case 'ArrowUp':
        e.preventDefault();
        if (isOpen) {
          setHighlightedIndex(prev => 
            prev > 0 ? prev - 1 : filteredOptions.length - 1
          );
        }
        break;
      
      case 'Enter':
        e.preventDefault();
        if (isOpen && highlightedIndex >= 0 && highlightedIndex < filteredOptions.length) {
          handleOptionSelect(filteredOptions[highlightedIndex]);
        } else if (!isOpen) {
          setIsOpen(true);
        }
        break;
      
      case 'Escape':
        e.preventDefault();
        setIsOpen(false);
        setSearchTerm('');
        setHighlightedIndex(-1);
        break;
    }
  };

  // 处理点击外部关闭
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setSearchTerm('');
        setHighlightedIndex(-1);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const displayValue = isOpen ? searchTerm : getSelectedLabel();
  const showClearButton = allowClear && value && !disabled;

  return (
    <div 
      ref={containerRef}
      className={classNames(styles.container, className, {
        [styles.disabled]: disabled,
        [styles.open]: isOpen,
      })}
    >
      <div 
        className={styles.selector}
        onClick={handleContainerClick}
      >
        <input
          ref={inputRef}
          type="text"
          className={styles.input}
          value={displayValue}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          readOnly={!isOpen}
        />
        
        <div className={styles.suffix}>
          {showClearButton && (
            <button
              type="button"
              className={styles.clearButton}
              onClick={handleClear}
              onMouseDown={(e) => e.preventDefault()}
            >
              ✕
            </button>
          )}
          <span className={classNames(styles.arrow, { [styles.open]: isOpen })}>
            ▼
          </span>
        </div>
      </div>

      {isOpen && (
        <div className={styles.dropdown}>
          {filteredOptions.length > 0 ? (
            <div className={styles.optionList}>
              {filteredOptions.map((option, index) => (
                <div
                  key={option.value}
                  className={classNames(styles.option, {
                    [styles.highlighted]: index === highlightedIndex,
                    [styles.selected]: option.value === value,
                  })}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleOptionSelect(option)}
                  onMouseEnter={() => setHighlightedIndex(index)}
                >
                  <span className={styles.optionLabel}>{option.label}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className={styles.noOptions}>
              没有找到匹配的选项
            </div>
          )}
        </div>
      )}
    </div>
  );
} 