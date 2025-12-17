/**
 * DICOM状态管理
 * 使用Zustand管理DICOM数据、序列、图像状态
 */

import { create } from 'zustand';

export interface DicomMetadata {
  seriesInstanceUID: string;
  seriesDescription: string;
  instanceNumber: number;
  imagePosition: number[];
  imageOrientation: number[];
  modality: string;
  seriesNumber: number;
  imageType: string;
  windowCenter: number[];
  windowWidth: number[];
  rescaleIntercept: number;
  rescaleSlope: number;
}

export interface DicomData {
  filePath: string;
  imageId: string;  // 注册到cornerstone的imageId
  metadata: DicomMetadata;
}

export interface DicomSequence {
  seriesUID: string;
  seriesDescription: string;
  modality: string;
  images: DicomData[];
}

export interface ModalityDirectory {
  modalityType: string;
  modalityPath: string;
  modalityName: string;
  dirIds: string[];
  totalDirs: number;
}

interface DicomState {
  // 目录数据
  modalityDirectories: ModalityDirectory[];
  selectedModality: ModalityDirectory | null;
  selectedDirId: string | null;

  // DICOM序列数据
  sequences: DicomSequence[];
  selectedSequence: DicomSequence | null;
  currentImageIndex: number;

  // 当前图像
  currentImage: DicomData | null;

  // 状态
  loading: boolean;
  error: string | null;

  // 操作方法
  setModalityDirectories: (dirs: ModalityDirectory[]) => void;
  setSelectedModality: (modality: ModalityDirectory | null) => void;
  setSelectedDirId: (dirId: string | null) => void;
  setSequences: (sequences: DicomSequence[]) => void;
  setSelectedSequence: (sequence: DicomSequence | null) => void;
  setCurrentImageIndex: (index: number) => void;
  setCurrentImage: (image: DicomData | null) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  clearError: () => void;
}

export const useDicomStore = create<DicomState>((set, get) => ({
  // 初始状态
  modalityDirectories: [],
  selectedModality: null,
  selectedDirId: null,
  sequences: [],
  selectedSequence: null,
  currentImageIndex: 0,
  currentImage: null,
  loading: false,
  error: null,

  // 操作方法
  setModalityDirectories: (dirs) => set({ modalityDirectories: dirs }),

  setSelectedModality: (modality) => {
    const current = get();
    const oldModalityType = current.selectedModality?.modalityType;
    const newModalityType = modality?.modalityType;

    set({ selectedModality: modality });

    // 只有当模态真正变化时才清空数据
    if (oldModalityType !== newModalityType) {
      console.log('[DicomStore] 模态变化，清空数据', {
        oldModality: oldModalityType,
        newModality: newModalityType
      });
      set({ sequences: [], selectedSequence: null, currentImage: null });
    }
  },

  setSelectedDirId: (dirId) => {
    set({ selectedDirId: dirId });
    // 清空相关数据
    set({ sequences: [], selectedSequence: null, currentImage: null });
  },

  setSequences: (sequences) => {
    const { selectedSequence: current } = get();

    // 智能更新：仅在序列真正变化时才重置selectedSequence
    const firstSequence = sequences.length > 0 ? sequences[0] : null;

    // 检查是否真的需要更新selectedSequence
    const shouldUpdateSelectedSequence =
      !current || // 当前没有选中序列
      !firstSequence || // 新序列为空
      current.seriesUID !== firstSequence.seriesUID; // 序列UID变化

    if (shouldUpdateSelectedSequence) {
      set({
        sequences,
        selectedSequence: firstSequence,
        currentImageIndex: 0
      });

      if (firstSequence?.images && firstSequence.images.length > 0) {
        set({ currentImage: firstSequence.images[0] });
      } else {
        set({ currentImage: null });
      }
    } else {
      // 仅更新sequences数组，保持selectedSequence不变
      set({ sequences });
    }
  },

  setSelectedSequence: (sequence) => {
    set({
      selectedSequence: sequence,
      currentImageIndex: 0
    });
    // 设置当前图像
    if (sequence && sequence.images.length > 0) {
      set({ currentImage: sequence.images[0] });
    } else {
      set({ currentImage: null });
    }
  },

  setCurrentImageIndex: (index) => {
    const { selectedSequence } = get();
    if (selectedSequence && index >= 0 && index < selectedSequence.images.length) {
      set({
        currentImageIndex: index,
        currentImage: selectedSequence.images[index]
      });
    }
  },

  setCurrentImage: (image) => set({ currentImage: image }),

  setLoading: (loading) => set({ loading }),

  setError: (error) => set({ error }),

  clearError: () => set({ error: null })
}));
