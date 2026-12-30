"use client";

import React from "react";
import { m as motion } from "motion/react";
import Link from "next/link";
import Modal from '@/components/ui/Modal';
import Icon from '@/components/ui/icons/Icon';
import { useLanguage } from '@/contexts/LanguageContext';

interface ListFormCelebrationProps {
  show: boolean;
  listId: string;
  listName: string;
  onClose: () => void;
}

export default function ListFormCelebration({ show, listId, listName, onClose }: ListFormCelebrationProps) {
  const { t } = useLanguage();
  return (
    <Modal isOpen={show} onClose={onClose} size="sm" ariaLabel={t("Celebração")}>
      {/* Background orbs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/3 left-1/3 w-72 h-72 bg-amber-500/[0.06] rounded-full blur-[100px]" />
        <div className="absolute bottom-1/3 right-1/3 w-64 h-64 bg-orange-500/[0.06] rounded-full blur-[100px]" />
      </div>

      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="relative max-w-md w-full p-8 rounded-3xl bg-white/[0.03] border border-white/[0.08] text-center"
      >
        {/* Sparkle animation */}
        <motion.div
          initial={{ scale: 0, rotate: -180 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ delay: 0.2, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="w-20 h-20 mx-auto mb-6 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center shadow-xl shadow-amber-500/20"
        >
          <Icon name="faiscas" className="h-10 w-10 text-white" />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.5 }}
        >
          <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight mb-2">
            {t("Lista Criada!")}
          </h2>
          <p className="text-white/40 mb-8">
            {t("A tua lista")} <span className="text-amber-400 font-semibold">"{listName}"</span> {t("foi criada com sucesso.")}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5, duration: 0.5 }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <Link
            href={`/lists/${listId}`}
            className="flex-1 py-3.5 px-5 bg-amber-500 text-black font-semibold rounded-2xl hover:shadow-xl hover:shadow-amber-500/20 transition-all duration-200 flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-[0.98]"
          >
            <Icon name="olho" className="h-4 w-4" />
            {t("Ver Lista")}
          </Link>
          <button
            onClick={onClose}
            className="py-3.5 px-5 bg-white/[0.06] border border-white/[0.08] text-white/60 font-semibold rounded-2xl hover:bg-white/[0.1] transition-all duration-200 flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-[0.98]"
          >
            <Icon name="partilhar" className="h-4 w-4" />
            {t("Fechar")}
          </button>
        </motion.div>
      </motion.div>
    </Modal>
  );
}
