import { I18nService } from './service';
import { Locale, Translation } from './types';

export class TranslationLoader {
  private i18n: I18nService;

  constructor(i18n: I18nService) {
    this.i18n = i18n;
  }

  // ============================================================================
  // Bundle Loading
  // ============================================================================

  loadNamespace(locale: Locale, namespace: string, translations: Translation): void {
    this.i18n.loadBundle(locale, namespace, translations);
  }

  loadAllTranslations(translations: Record<Locale, Record<string, Translation>>): void {
    for (const [locale, namespaces] of Object.entries(translations)) {
      for (const [namespace, content] of Object.entries(namespaces)) {
        this.i18n.loadBundle(locale as Locale, namespace, content);
      }
    }
  }

  // ============================================================================
  // Default Translations
  // ============================================================================

  loadDefaultTranslations(): void {
    // English
    this.loadNamespace('en', 'common', {
      save: 'Save',
      cancel: 'Cancel',
      delete: 'Delete',
      edit: 'Edit',
      create: 'Create',
      search: 'Search',
      loading: 'Loading...',
      error: 'Error',
      success: 'Success',
    });

    this.loadNamespace('en', 'nav', {
      dashboard: 'Dashboard',
      demands: 'Demands',
      offers: 'Offers',
      projects: 'Projects',
      clients: 'Clients',
      analytics: 'Analytics',
      settings: 'Settings',
    });

    this.loadNamespace('en', 'demands', {
      title: 'AI Demand Hunter',
      description: 'Discover high-value opportunities across the web',
      scanNow: 'Scan Now',
      totalDemands: 'Total Demands',
      qualified: 'Qualified',
      highValue: 'High Value',
      converted: 'Converted',
    });

    this.loadNamespace('en', 'offers', {
      title: 'AI Offer Generator',
      description: 'Create compelling proposals and offers with AI',
      generateOffer: 'Generate Offer',
      totalOffers: 'Total Offers',
      sent: 'Sent',
      accepted: 'Accepted',
      conversionRate: 'Conversion Rate',
    });

    // Spanish
    this.loadNamespace('es', 'common', {
      save: 'Guardar',
      cancel: 'Cancelar',
      delete: 'Eliminar',
      edit: 'Editar',
      create: 'Crear',
      search: 'Buscar',
      loading: 'Cargando...',
      error: 'Error',
      success: 'Éxito',
    });

    this.loadNamespace('es', 'nav', {
      dashboard: 'Panel',
      demands: 'Demandas',
      offers: 'Ofertas',
      projects: 'Proyectos',
      clients: 'Clientes',
      analytics: 'Analíticas',
      settings: 'Configuración',
    });

    // French
    this.loadNamespace('fr', 'common', {
      save: 'Enregistrer',
      cancel: 'Annuler',
      delete: 'Supprimer',
      edit: 'Modifier',
      create: 'Créer',
      search: 'Rechercher',
      loading: 'Chargement...',
      error: 'Erreur',
      success: 'Succès',
    });

    this.loadNamespace('fr', 'nav', {
      dashboard: 'Tableau de bord',
      demands: 'Demandes',
      offers: 'Offres',
      projects: 'Projets',
      clients: 'Clients',
      analytics: 'Analyses',
      settings: 'Paramètres',
    });

    // German
    this.loadNamespace('de', 'common', {
      save: 'Speichern',
      cancel: 'Abbrechen',
      delete: 'Löschen',
      edit: 'Bearbeiten',
      create: 'Erstellen',
      search: 'Suchen',
      loading: 'Laden...',
      error: 'Fehler',
      success: 'Erfolg',
    });

    // Chinese
    this.loadNamespace('zh', 'common', {
      save: '保存',
      cancel: '取消',
      delete: '删除',
      edit: '编辑',
      create: '创建',
      search: '搜索',
      loading: '加载中...',
      error: '错误',
      success: '成功',
    });

    this.loadNamespace('zh', 'nav', {
      dashboard: '仪表盘',
      demands: '需求',
      offers: '报价',
      projects: '项目',
      clients: '客户',
      analytics: '分析',
      settings: '设置',
    });

    // Japanese
    this.loadNamespace('ja', 'common', {
      save: '保存',
      cancel: 'キャンセル',
      delete: '削除',
      edit: '編集',
      create: '作成',
      search: '検索',
      loading: '読み込み中...',
      error: 'エラー',
      success: '成功',
    });
  }
}

export function createTranslationLoader(i18n: I18nService): TranslationLoader {
  return new TranslationLoader(i18n);
}
