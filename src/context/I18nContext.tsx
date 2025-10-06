// src/context/I18nContext.tsx
/* eslint-disable import/no-named-as-default-member */
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import * as Localization from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next, useTranslation as useI18NextTranslation } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'i18n.lang' as const;

const resources = {
  en: {
    common: {
      appName: 'RoPadel',
      welcome: 'Welcome',
      welcomeName: 'Welcome, {{name}}!',
      signIn: 'Sign In',
      signUp: 'Sign Up',
      email: 'Email',
      password: 'Password',
      haveAccount: 'Already have an account?',
      noAccount: "Don't have an account?",
      logout: 'Log out',
      continue: 'Continue',
      home: 'Home',
      newGame: 'New Game',
      account: 'Account',
      accountTitle: 'Account',
      language: 'Language',
      theme: 'Theme',
      editProfile: 'Edit Profile',
      elo: 'ELO',
      credits: 'Credits',
      stats: 'Stats',
      gamesWon: 'Games won',
      gamesLost: 'Games lost',
      name: 'Name',
      phone: 'Phone',
      gender: 'Gender',
      hand: 'Hand',
      tshirt: 'T-Shirt',
      changePhoto: 'Change photo',
      save: 'Save',
      createGame: 'Create New Game',
      location: 'Location',
      club: 'Club',
      date: 'Date',
      time: 'Time',
      duration: 'Duration',
      level: 'Level',
      // duration labels
      duration_1h: '1 hour',
      duration_1_5h: '1.5 hours',
      duration_2h: '2 hours',
      // level labels
      level_beginner: 'Beginner',
      level_intermediate: 'Intermediate',
      level_advanced: 'Advanced',
      // helper messages
      noLocationsConfigured: 'No locations configured',
      selectLocationFirst: 'Select a location first',
      noClubsHere: 'No clubs in this location',
      // alerts
      incompleteForm: 'Please complete all fields.',
      pastTimeError: 'Start time is in the past.',
      gameCreated: 'Game created',

      // Home list
      upcomingEvents: 'Upcoming Padel Events',
      noUpcoming: 'No upcoming events.',
      playersCount: '{{count}} / {{max}} players',
      americanoDefaultName: 'Americano Event',
      friendlyGameDefaultName: 'Friendly Game',
      joinGame: 'Join Game',
      leaveGame: 'Leave Game',
      working: 'Working…',
      actionFailed: 'Action failed. Please try again.',
      gameStarted: 'Game already started.',
      gameCompleted: 'Game already completed.',
      permissionDenied: 'Missing or insufficient permissions.',
      // Optional:
      shareOnWhatsApp: 'Share on WhatsApp',
      padelGame: 'Padel Game',
      playersLabel: 'Players',
      reservesLabel: 'Reserves',
      live: 'LIVE',
      startsInXMin: 'Starts in {{m}} min',
      assignTeams: 'Assign Teams',
      startMatch: 'Start match',
      enterScores: 'Enter scores',
      team1: 'Team 1',
      team2: 'Team 2',
      setN: 'Set {{n}}',
      cancel: 'Cancel',
      startFailed: 'Could not start the match.',
      scoreSaved: 'Score saved.',
      level_expert: 'Expert',
      level_prompt: 'Choose your current level (for a fair start)',
      level_beginner_desc: 'New to padel / just a few sessions.',
      level_intermediate_desc: 'Plays regularly, consistent rallies.',
      level_advanced_desc: 'Strong control, tactics, and positioning.',
      level_expert_desc: 'Tournament/competition level.',
      startAt: 'start at {{level}}',
      creatingAccount: 'Creating account…',
      preferredClubs: 'Preferred Clubs',
      preferredClubsInfo: 'Select your preferred locations and clubs. These choices help you discover and create matches at those clubs.',
      locations: 'locations',
      noPreferredClubs: 'No preferred clubs yet',
      manage: 'Manage',
      yourLocations: 'Your locations',
      clubsSaved: 'Preferred clubs saved',
      clubsSaveFailed: 'Failed to save preferred clubs',
      endMatch: "End match",
      eloUpdated: 'Elo updated. Match closed.',
      finalScore: 'Final score',
      setLabel: 'Set {{index}}',
      createMorningSmash: 'Create Morning Smash',
      createMorningSmashNote: 'Admin-only: schedule a new Morning Smash session.',
      ms_create_title: 'Create Morning Smash',
      ms_field_date: 'Date',
      ms_field_time: 'Start time',
      ms_field_club: 'Club',
      ms_field_location: 'Location',
      ms_field_courts: 'Allocated courts',
      ms_field_cost: 'Credits cost',
      ms_field_round: 'Round length (mins)',
      ms_field_cutoff: 'Free-cancel cutoff',
      ms_cutoff_help: 'After this time, players are refunded only if replaced.',
      ms_btn_create: 'Create',
      ms_btn_creating: 'Creating…',
      ms_toast_created: 'Morning Smash created.',
      ms_err_fill: 'Please fill all required fields.',
      ms_err_generic: 'Could not create the event.',
      ms_label_today_2000: 'Today 20:00',
      ms_label_yesterday_2000: 'Yesterday 20:00',
      ms_label_evening_before: 'Evening before 20:00',
      ms_only_admin: 'Only admins can create Morning Smash.',
      leaveAndRefund: 'Leave & refund',
      requestReplacement: 'Request replacement',
      cancelReplacementRequest: 'Cancel replacement request',
      requestReplacementConfirm: 'Free cancel ended. You will be refunded only if a replacement is found. Send a replacement request to the admin?',
      cancelReplacementConfirm: 'Cancel your replacement request?',
      refundInfo: 'Free cancel ended. Refund only if a replacement is confirmed by the admin.',
    },
  },
  ro: {
    common: {
      appName: 'RoPadel',
      welcome: 'Bun venit',
      welcomeName: 'Bun venit, {{name}}!',
      signIn: 'Autentificare',
      signUp: 'Înregistrare',
      email: 'Email',
      password: 'Parolă',
      haveAccount: 'Ai deja cont?',
      noAccount: 'Nu ai cont?',
      logout: 'Deconectare',
      continue: 'Continuă',
      home: 'Acasă',
      newGame: 'Joc nou',
      account: 'Cont',
      accountTitle: 'Cont',
      language: 'Limba',
      theme: 'Temă',
      editProfile: 'Editează profilul',
      elo: 'ELO',
      credits: 'Credite',
      stats: 'Statistici',
      gamesWon: 'Meciuri câștigate',
      gamesLost: 'Meciuri pierdute',
      name: 'Nume',
      phone: 'Telefon',
      gender: 'Gen',
      hand: 'Mână',
      tshirt: 'Tricou',
      changePhoto: 'Schimbă fotografia',
      save: 'Salvează',
      createGame: 'Creează joc nou',
      location: 'Locație',
      club: 'Club',
      date: 'Dată',
      time: 'Oră',
      duration: 'Durată',
      level: 'Nivel',
      // duration labels
      duration_1h: '1 oră',
      duration_1_5h: '1 oră și 30 min',
      duration_2h: '2 ore',
      // level labels
      level_beginner: 'Începător',
      level_intermediate: 'Intermediar',
      level_advanced: 'Avansat',
      // helper messages
      noLocationsConfigured: 'Nu sunt locații configurate',
      selectLocationFirst: 'Selectează mai întâi o locație',
      noClubsHere: 'Nu există cluburi în această locație',
      // alerts
      incompleteForm: 'Te rugăm să completezi toate câmpurile.',
      pastTimeError: 'Ora de start este în trecut.',
      gameCreated: 'Joc creat',

      // Home list
      upcomingEvents: 'Evenimente de padel în curând',
      noUpcoming: 'Nu există evenimente viitoare.',
      playersCount: '{{count}} / {{max}} jucători',
      americanoDefaultName: 'Eveniment Americano',
      friendlyGameDefaultName: 'Meci amical',
      joinGame: 'Intră în joc',
      leaveGame: 'Părăsește jocul',
      working: 'Se procesează…',
      actionFailed: 'Acțiune eșuată. Încearcă din nou.',
      gameStarted: 'Meciul a început deja.',
      gameCompleted: 'Meciul s-a încheiat.',
      permissionDenied: 'Permisiuni insuficiente.',
      // Optional:
      shareOnWhatsApp: 'Distribuie pe WhatsApp',
      padelGame: 'Meci de Padel',
      playersLabel: 'Jucători',
      reservesLabel: 'Rezerve',
      live: 'LIVE',
      startsInXMin: 'Începe în {{m}} min',
      assignTeams: 'Atribuie echipe',
      startMatch: 'Pornește meciul',
      enterScores: 'Introdu scorul',
      team1: 'Echipa 1',
      team2: 'Echipa 2',
      setN: 'Setul {{n}}',
      cancel: 'Anulează',
      // save: 'Salvează',
      startFailed: 'Nu s-a putut porni meciul.',
      scoreSaved: 'Scor salvat.',
      level_expert: 'Expert',
      level_prompt: 'Alege nivelul tău actual (pentru un start corect)',
      level_beginner_desc: 'Începător în padel / câteva ședințe.',
      level_intermediate_desc: 'Joacă regulat, schimburi constante.',
      level_advanced_desc: 'Control, tactică și poziționare bune.',
      level_expert_desc: 'Nivel de turneu/competiție.',
      startAt: 'începe la {{level}}',
      creatingAccount: 'Se creează contul…',
      preferredClubs: 'Cluburi Preferate',
      preferredClubsInfo: 'Alege locațiile și cluburile preferate. Selecțiile tale te ajută să găsești și să creezi meciuri în acele cluburi.',
      locations: 'locații',
      noPreferredClubs: 'Niciun club preferat încă',
      manage: 'Gestionează',
      yourLocations: 'Locațiile tale',
      clubsSaved: 'Cluburile preferate au fost salvate',
      clubsSaveFailed: 'Salvarea cluburilor a eșuat',
      endMatch: 'Încheie meciul',
      eloUpdated: 'Elo actualizat. Meci încheiat.',
      finalScore: 'Scor final',
      setLabel: 'Setul {{index}}',
      createMorningSmash: 'Creează Morning Smash',
      createMorningSmashNote: 'Doar pentru administratori: programează un nou Morning Smash.',
      ms_create_title: 'Creează Morning Smash',
      ms_field_date: 'Data',
      ms_field_time: 'Ora de start',
      ms_field_club: 'Club',
      ms_field_location: 'Locație',
      ms_field_courts: 'Terenuri alocate',
      ms_field_cost: 'Cost în credite',
      ms_field_round: 'Durata rundei (min)',
      ms_field_cutoff: 'Limită anulare gratuită',
      ms_cutoff_help: 'După această oră, rambursarea se face doar dacă locul este înlocuit.',
      ms_btn_create: 'Creează',
      ms_btn_creating: 'Se creează…',
      ms_toast_created: 'Morning Smash a fost creat.',
      ms_err_fill: 'Completează câmpurile obligatorii.',
      ms_err_generic: 'Nu am putut crea evenimentul.',
      ms_label_today_2000: 'Astăzi 20:00',
      ms_label_yesterday_2000: 'Ieri 20:00',
      ms_label_evening_before: 'Seara dinainte 20:00',
      ms_only_admin: 'Doar administratorii pot crea Morning Smash.',
      leaveAndRefund: 'Părăsește și primește creditul înapoi',
      requestReplacement: 'Solicită înlocuire',
      cancelReplacementRequest: 'Anulează solicitarea de înlocuire',
      requestReplacementConfirm: 'Perioada de anulare gratuită a expirat. Vei primi creditele doar dacă ești înlocuit. Trimiți o solicitare administratorului?',
      cancelReplacementConfirm: 'Anulezi solicitarea de înlocuire?',
      refundInfo: 'Perioada de anulare gratuită a expirat. Rambursarea se face doar dacă ești înlocuit de administrator.',
    },
  },
};

let inited = false;

function getDeviceLang(): 'en' | 'ro' {
  const locales = Localization.getLocales?.() ?? [];
  const tag = locales[0]?.languageTag ?? '';
  return tag.startsWith('ro') ? 'ro' : 'en';
}

function ensureI18n() {
  if (inited) return;
  i18n.use(initReactI18next).init({
    compatibilityJSON: 'v4',
    resources,
    lng: 'en',                // temporary; we’ll switch below
    fallbackLng: 'en',
    ns: ['common'],
    defaultNS: 'common',
    interpolation: { escapeValue: false },
  });
  inited = true;
}

type I18nCtx = {
  lang: 'en' | 'ro';
  setLang: (l: 'en' | 'ro') => void;
};

const Ctx = createContext<I18nCtx>({ lang: 'en', setLang: () => { } });

export const useI18n = () => useContext(Ctx);

// Simple hook proxy
export function useT() {
  ensureI18n();
  return useI18NextTranslation('common').t;
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  ensureI18n();

  // null = not loaded yet (prevents flash)
  const [lang, setLangState] = useState<'en' | 'ro' | null>(null);

  // Load saved language (or device default) once
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const saved = await AsyncStorage.getItem(STORAGE_KEY);
        const initial: 'en' | 'ro' =
          saved === 'en' || saved === 'ro' ? (saved as 'en' | 'ro') : getDeviceLang();
        if (!mounted) return;
        setLangState(initial);
        // eslint-disable-next-line import/no-named-as-default-member
        await i18n.changeLanguage(initial);
      } catch {
        const fallback = getDeviceLang();
        if (!mounted) return;
        setLangState(fallback);
        // eslint-disable-next-line import/no-named-as-default-member
        i18n.changeLanguage(fallback);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Setter that also persists
  const setLang = useMemo(
    () => (l: 'en' | 'ro') => {
      setLangState(l);
      AsyncStorage.setItem(STORAGE_KEY, l).catch(() => { });
      // eslint-disable-next-line import/no-named-as-default-member
      i18n.changeLanguage(l);
    },
    []
  );

  // Don’t render children until we know the language
  if (!lang) return null;

  return <Ctx.Provider value={{ lang, setLang }}>{children}</Ctx.Provider>;
}
