import {
  buildLocationOptions,
  buildSensorOptions,
  createInitialSelection,
  hasExportSelection,
  prepareExportRequest,
  resolveSelectedSensors,
} from './utils/build-export-payload';
import {
  ExportErrorAlert,
  ExportFeedback,
  ExportFilters,
  ExportHelp,
  ExportProgress,
  ExportSummary,
} from './components';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { fetchSensors, selectSensors, selectSensorsError, selectSensorsLoading } from '@/store/slices/sensorsSlice';
import { selectAuthStatus } from '@/store/slices/authSlice';
import { GlassCard, GradientText, Section, SectionHeading } from '@/components';
import { defaultDateRange, todayInSaoPaulo } from './utils/date-range';
import { toLocationState } from '@/components/auth/utils/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useExportReadings } from './hooks/useExportReadings';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from '@/i18n';

/**
 * Seção de exportação das leituras dos sensores em CSV.
 *
 * Consome `POST /v1/sensor-readings/export`. No modo por sensores o body leva
 * os IDs; nos modos por localidade leva apenas o geocode de município/estado.
 */
export function ReadingsExport() {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const sensors = useSelector(selectSensors);
  const sensorsLoading = useSelector(selectSensorsLoading);
  const sensorsError = useSelector(selectSensorsError);
  const authStatus = useSelector(selectAuthStatus);
  const authRequired = authStatus === 'anonymous';
  /** Destino `from` para voltar à seção após o login. */
  const loginState = useMemo(() => ({ from: toLocationState(location) }), [location]);

  const {
    status,
    error: exportError,
    result,
    downloadedBytes,
    elapsedMs,
    exportNow,
    cancel,
    reset,
    retry,
    downloadAgain,
  } = useExportReadings();

  const [range, setRange] = useState(defaultDateRange);
  const [selecao, setSelecao] = useState(createInitialSelection);
  const [precision, setPrecision] = useState(2);
  const [formError, setFormError] = useState(null);

  /** Data máxima permitida, calculada no fuso de São Paulo. */
  const today = useMemo(() => todayInSaoPaulo(), []);
  const exporting = status === 'exporting';

  /** Carrega os sensores uma vez, se a lista ainda estiver vazia. */
  useEffect(() => {
    if (!sensors.length) dispatch(fetchSensors());
  }, [dispatch, sensors.length]);

  /** Ao voltar autenticado, descarta o erro de sessão da tentativa anterior. */
  useEffect(() => {
    if (!authRequired && exportError?.code === 'AUTH_REQUIRED') reset();
  }, [authRequired, exportError, reset]);

  /** Opções de sensores para o filtro. */
  const sensorOptions = useMemo(() => buildSensorOptions(sensors), [sensors]);
  /** Opções de município e estado para o filtro. */
  const locationOptions = useMemo(
    () => ({
      municipio: buildLocationOptions(sensors, 'municipio'),
      estado: buildLocationOptions(sensors, 'estado'),
    }),
    [sensors]
  );

  /** Sensores selecionados a partir da seleção atual. */
  const selectedSensors = useMemo(() => resolveSelectedSensors(sensors, selecao), [sensors, selecao]);
  const redeArCount = selectedSensors.filter((sensor) => sensor.source === 'RedeAr').length;
  const purpleAirCount = selectedSensors.filter((sensor) => sensor.source === 'purpleAir').length;

  /** Recarrega a lista de sensores. */
  const handleSensorsRetry = useCallback(() => dispatch(fetchSensors()), [dispatch]);

  /** Atualiza a seleção e limpa resultado/erro da exportação anterior. */
  const handleSelectionChange = useCallback(
    (nextSelection) => {
      if (exporting) return;
      setFormError(null);
      reset();
      setSelecao(nextSelection);
    },
    [exporting, reset]
  );

  /** Atualiza o período e limpa resultado/erro da exportação anterior. */
  const handleRangeChange = useCallback(
    (nextRange) => {
      if (exporting) return;
      setFormError(null);
      reset();
      setRange(nextRange);
    },
    [exporting, reset]
  );

  /** Atualiza a precisão e limpa resultado/erro da exportação anterior. */
  const handlePrecisionChange = useCallback(
    (nextPrecision) => {
      if (exporting) return;
      setFormError(null);
      reset();
      setPrecision(nextPrecision);
    },
    [exporting, reset]
  );

  /** Valida o formulário e inicia a exportação (ou leva ao login). */
  const handleSubmit = (event) => {
    event.preventDefault();
    if (exporting) return;

    // A exportação é autenticada: sem sessão, leva ao login e volta para cá.
    if (authRequired) {
      navigate('/login', { state: loginState });
      return;
    }

    const prepared = prepareExportRequest({
      sensors,
      selecao,
      startDate: range.startDate,
      endDate: range.endDate,
      precision,
      today,
    });

    if (prepared.errors.length > 0) {
      setFormError(prepared.errors[0]);
      return;
    }

    setFormError(null);
    exportNow(prepared.payload);
  };

  /** Repete a exportação; sem sessão, redireciona para o login. */
  const handleRetry = useCallback(() => {
    if (authRequired) {
      navigate('/login', { state: loginState });
      return;
    }
    retry();
  }, [authRequired, loginState, navigate, retry]);

  const hasSelection = hasExportSelection(selecao);

  return (
    <Section id="dados" alt className="ReadingsExportComponent">
      <SectionHeading subtitle={t('exportData.subtitle')}>
        <GradientText>{t('exportData.title1')}</GradientText> {t('exportData.title2')}
      </SectionHeading>

      <div className="max-w-[1280px] mx-auto">
        <GlassCard className="p-6 max-md:p-4">
          {sensorsError && (
            <ExportErrorAlert
              className="mb-5"
              message={t(sensorsError)}
              onRetry={handleSensorsRetry}
              retryLabel={t('common.retry')}
            />
          )}

          {authRequired && (
            <div
              role="status"
              className="mb-5 flex flex-wrap items-center gap-3 rounded-[10px] border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
            >
              <i className="fas fa-lock" aria-hidden="true" />
              <div className="flex-1 min-w-[220px]">
                <p className="font-semibold m-0">{t('exportData.authRequiredTitle')}</p>
                <p className="mt-0.5 text-xs m-0">{t('exportData.authRequired')}</p>
              </div>
              <Link
                to="/login"
                state={loginState}
                className="rounded-[10px] border border-amber-300 bg-white/70 px-3 py-1.5 text-xs font-semibold text-amber-800 no-underline hover:bg-white transition-colors"
              >
                <i className="fas fa-right-to-bracket mr-1" aria-hidden="true" />
                {t('exportData.authRequiredAction')}
              </Link>
            </div>
          )}

          <form onSubmit={handleSubmit} aria-busy={exporting}>
            <ExportFilters
              selecao={selecao}
              onSelectionChange={handleSelectionChange}
              range={range}
              onRangeChange={handleRangeChange}
              precision={precision}
              onPrecisionChange={handlePrecisionChange}
              sensorOptions={sensorOptions}
              locationOptions={locationOptions}
              today={today}
              disabled={exporting || sensorsLoading}
            />

            <ExportSummary
              redeArCount={redeArCount}
              purpleAirCount={purpleAirCount}
              startDate={range.startDate}
              endDate={range.endDate}
              precision={precision}
            />

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={exporting || (!authRequired && sensorsLoading)}
                className="inline-flex cursor-pointer items-center gap-2 rounded-[10px] bg-laranja px-5 py-2.5 text-sm font-semibold text-white shadow transition-colors hover:bg-laranja-hover disabled:cursor-not-allowed disabled:opacity-60"
              >
                <i
                  className={`fas ${
                    authRequired ? 'fa-right-to-bracket' : exporting ? 'fa-spinner fa-spin' : 'fa-download'
                  }`}
                  aria-hidden="true"
                />
                {authRequired
                  ? t('exportData.authRequiredAction')
                  : exporting
                    ? t('exportData.downloadingButton')
                    : t('exportData.download')}
              </button>
              {!hasSelection && !formError && (
                <span className="text-xs text-text-light">{t('exportData.emptySelection')}</span>
              )}
            </div>
          </form>

          {exporting && <ExportProgress downloadedBytes={downloadedBytes} elapsedMs={elapsedMs} onCancel={cancel} />}

          {!exporting && (
            <ExportFeedback
              formError={formError}
              error={exportError}
              result={result}
              onRetry={handleRetry}
              retryLabel={
                exportError?.code === 'AUTH_REQUIRED'
                  ? t('exportData.authRequiredAction')
                  : t('exportData.retry')
              }
              onDownloadAgain={downloadAgain}
            />
          )}

          <ExportHelp />
        </GlassCard>
      </div>
    </Section>
  );
}
