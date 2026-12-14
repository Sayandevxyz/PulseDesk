import { useEffect, useState } from 'react';
import { ModalDialog } from './ModalDialog';

const INITIAL_VALUES = {
  name: '',
  url: 'https://',
  intervalSeconds: 60,
  expectedStatus: 200,
  timeoutMs: 5000,
  isActive: true,
};

function validateServiceForm(values) {
  const errors = {};
  if (!values.name || values.name.trim().length < 2) {
    errors.name = 'Service name must be at least 2 characters.';
  }
  try {
    const parsed = new URL(values.url.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      errors.url = 'URL must use http:// or https://.';
    }
  } catch {
    errors.url = 'Enter a valid URL (e.g., https://api.example.com/health).';
  }
  const interval = Number(values.intervalSeconds);
  if (!Number.isInteger(interval) || interval < 10 || interval > 3600) {
    errors.intervalSeconds = 'Interval must be between 10 and 3600 seconds.';
  }
  const expected = Number(values.expectedStatus);
  if (!Number.isInteger(expected) || expected < 100 || expected > 599) {
    errors.expectedStatus = 'Expected status must be between 100 and 599.';
  }
  const timeout = Number(values.timeoutMs);
  if (!Number.isInteger(timeout) || timeout < 500 || timeout > 30000) {
    errors.timeoutMs = 'Timeout must be between 500 and 30000 ms.';
  }
  return errors;
}

export function ServiceFormModal({ open, onClose, onSubmit, initialService = null }) {
  const [values, setValues] = useState(INITIAL_VALUES);
  const [touched, setTouched] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setValues(
        initialService
          ? {
              name: initialService.name,
              url: initialService.url,
              intervalSeconds: initialService.intervalSeconds,
              expectedStatus: initialService.expectedStatus,
              timeoutMs: initialService.timeoutMs,
              isActive: initialService.isActive,
            }
          : INITIAL_VALUES
      );
      setTouched({});
      setServerError('');
      setSubmitting(false);
    }
  }, [open, initialService]);

  const errors = validateServiceForm(values);

  const handleChange = (field) => (event) => {
    const nextValue = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setValues((prev) => ({ ...prev, [field]: nextValue }));
  };

  const handleBlur = (field) => () => {
    setTouched((prev) => ({ ...prev, [field]: true }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setTouched({
      name: true,
      url: true,
      intervalSeconds: true,
      expectedStatus: true,
      timeoutMs: true,
    });

    if (Object.keys(errors).length > 0) {
      return;
    }

    setSubmitting(true);
    setServerError('');
    try {
      await onSubmit({
        name: values.name.trim(),
        url: values.url.trim(),
        intervalSeconds: Number(values.intervalSeconds),
        expectedStatus: Number(values.expectedStatus),
        timeoutMs: Number(values.timeoutMs),
        isActive: Boolean(values.isActive),
      });
      onClose();
    } catch (err) {
      setServerError(err.message || 'Could not save service.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemoFlaky = () => {
    setValues({
      name: 'Demo Flaky API',
      url: 'http://localhost:5000/demo/flaky',
      intervalSeconds: 30,
      expectedStatus: 200,
      timeoutMs: 4000,
      isActive: true,
    });
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={initialService ? 'Edit Service' : 'Add Monitored Service'}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {serverError ? (
          <div
            role="alert"
            className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-700 dark:text-rose-300"
          >
            {serverError}
          </div>
        ) : null}

        {!initialService ? (
          <div className="flex items-center justify-between rounded-lg border border-blue-500/20 bg-blue-500/5 px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-300">
            <span>Want to test incident auto-open & recovery right away?</span>
            <button
              type="button"
              onClick={fillDemoFlaky}
              className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
            >
              Use /demo/flaky
            </button>
          </div>
        ) : null}

        <div>
          <label htmlFor="svc-name" className="block text-sm font-medium">
            Service Name
          </label>
          <p id="svc-name-hint" className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Friendly name shown on dashboards and incidents
          </p>
          <input
            id="svc-name"
            type="text"
            required
            autoFocus
            value={values.name}
            onChange={handleChange('name')}
            onBlur={handleBlur('name')}
            aria-describedby={
              touched.name && errors.name ? 'svc-name-hint svc-name-err' : 'svc-name-hint'
            }
            aria-invalid={Boolean(touched.name && errors.name)}
            placeholder="Billing API"
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
          />
          {touched.name && errors.name ? (
            <p id="svc-name-err" className="mt-1 text-xs text-rose-600 dark:text-rose-400">
              {errors.name}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="svc-url" className="block text-sm font-medium">
            Endpoint URL
          </label>
          <p id="svc-url-hint" className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Full HTTP or HTTPS health check URL
          </p>
          <input
            id="svc-url"
            type="url"
            required
            value={values.url}
            onChange={handleChange('url')}
            onBlur={handleBlur('url')}
            aria-describedby={
              touched.url && errors.url ? 'svc-url-hint svc-url-err' : 'svc-url-hint'
            }
            aria-invalid={Boolean(touched.url && errors.url)}
            placeholder="https://api.example.com/health"
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
          />
          {touched.url && errors.url ? (
            <p id="svc-url-err" className="mt-1 text-xs text-rose-600 dark:text-rose-400">
              {errors.url}
            </p>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="svc-interval" className="block text-sm font-medium">
              Interval (sec)
            </label>
            <input
              id="svc-interval"
              type="number"
              min={10}
              max={3600}
              required
              value={values.intervalSeconds}
              onChange={handleChange('intervalSeconds')}
              onBlur={handleBlur('intervalSeconds')}
              aria-invalid={Boolean(touched.intervalSeconds && errors.intervalSeconds)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
            />
            {touched.intervalSeconds && errors.intervalSeconds ? (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {errors.intervalSeconds}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="svc-status" className="block text-sm font-medium">
              Expected HTTP
            </label>
            <input
              id="svc-status"
              type="number"
              min={100}
              max={599}
              required
              value={values.expectedStatus}
              onChange={handleChange('expectedStatus')}
              onBlur={handleBlur('expectedStatus')}
              aria-invalid={Boolean(touched.expectedStatus && errors.expectedStatus)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
            />
            {touched.expectedStatus && errors.expectedStatus ? (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {errors.expectedStatus}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="svc-timeout" className="block text-sm font-medium">
              Timeout (ms)
            </label>
            <input
              id="svc-timeout"
              type="number"
              min={500}
              max={30000}
              step={100}
              required
              value={values.timeoutMs}
              onChange={handleChange('timeoutMs')}
              onBlur={handleBlur('timeoutMs')}
              aria-invalid={Boolean(touched.timeoutMs && errors.timeoutMs)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
            />
            {touched.timeoutMs && errors.timeoutMs ? (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{errors.timeoutMs}</p>
            ) : null}
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-sm font-medium">
          <input
            type="checkbox"
            checked={values.isActive}
            onChange={handleChange('isActive')}
            className="h-4 w-4 rounded border-slate-300"
          />
          Enable automated background monitoring
        </label>

        <div className="flex justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {submitting ? 'Saving...' : initialService ? 'Save changes' : 'Add service'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
