import React, { useState, useRef, useEffect, useCallback } from 'react';
import classNames from 'classnames';
import styles from './SearchableSelect.module.less';

interface ISearchableSelectProps {
  className?: string;
  value: string;
  options: string[];
  placeholder?: string;
  onChange: (value: string) => void;
}

export default function SearchableSelect({
  className,
  value,
  options,
  placeholder = '请选择或搜索',
  onChange,
}: ISearchableSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filteredOptions, setFilteredOptions] = useState<string[]>(options);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // 过滤选项
  useEffect(() => {
    if (!searchTerm) {
      setFilteredOptions(options);
    } else {
      const filtered = options.filter(option =>
        option.toLowerCase().includes(searchTerm.toLowerCase())
      );
      setFilteredOptions(filtered);
    }
  }, [searchTerm, options]);

  // 点击外部关闭下拉框
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
              ) {
          setIsOpen(false);
          setSearchTerm('');
          setHighlightedIndex(-1);
        }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // 打开下拉框
  const handleInputClick = useCallback(() => {
    setIsOpen(true);
    setSearchTerm('');
    setHighlightedIndex(-1);
  }, []);

  // 搜索输入变化
  const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
    setIsOpen(true);
  }, []);

  // 选择选项
  const handleOptionClick = useCallback((option: string) => {
    onChange(option);
    setIsOpen(false);
    setSearchTerm('');
    setHighlightedIndex(-1);
  }, [onChange]);

  // 键盘导航
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  // 重置高亮索引当选项改变时
  useEffect(() => {
    setHighlightedIndex(-1);
  }, [filteredOptions]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setIsOpen(false);
      setSearchTerm('');
      setHighlightedIndex(-1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (highlightedIndex >= 0 && highlightedIndex < filteredOptions.length) {
        handleOptionClick(filteredOptions[highlightedIndex]);
      } else if (filteredOptions.length === 1) {
        handleOptionClick(filteredOptions[0]);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
      } else {
        setHighlightedIndex(prev => 
          prev < filteredOptions.length - 1 ? prev + 1 : 0
        );
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (isOpen) {
        setHighlightedIndex(prev => 
          prev > 0 ? prev - 1 : filteredOptions.length - 1
        );
      }
    }
  }, [filteredOptions, handleOptionClick, highlightedIndex, isOpen]);

  // 清空值
  const handleClear = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    onChange('');
    setSearchTerm('');
    setIsOpen(false);
    setHighlightedIndex(-1);
    inputRef.current?.focus();
  }, [onChange]);

  // 显示的值
  const displayValue = isOpen ? searchTerm : value || '';
  const showClearButton = !isOpen && value && value.length > 0;

  return (
    <div className={classNames(styles.searchableSelect, className)} ref={dropdownRef}>
      <div className={styles.inputWrapper}>
        <input
          ref={inputRef}
          type="text"
          className={styles.input}
          value={displayValue}
          placeholder={placeholder}
          onClick={handleInputClick}
          onChange={handleSearchChange}
          onKeyDown={handleKeyDown}
          autoComplete="off"
        />
        {showClearButton && (
          <div
            className={styles.clearButton}
            onClick={handleClear}
            title="清空"
          >
            ×
          </div>
        )}
        <div
          className={classNames(styles.arrow, { [styles.open]: isOpen })}
          onClick={handleInputClick}
        >
          ▼
        </div>
      </div>

      {isOpen && (
        <div className={styles.dropdown}>
          {filteredOptions.length === 0 ? (
            <div className={styles.noOptions}>没有匹配的选项</div>
          ) : (
            filteredOptions.map((option, index) => (
              <div
                key={option}
                className={classNames(styles.option, {
                  [styles.selected]: option === value,
                  [styles.highlighted]: index === highlightedIndex,
                })}
                onClick={() => handleOptionClick(option)}
                onMouseEnter={() => setHighlightedIndex(index)}
              >
                {option}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
} 