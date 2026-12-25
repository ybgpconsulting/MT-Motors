import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { Car, CarStatus } from '../../../shared/types';
import {
  CAR_STATUSES,
  CONDITIONS,
  FUEL_TYPES,
  OWNERSHIP_OPTIONS,
  STATUS_LABELS,
  TRANSMISSIONS,
} from '../../../shared/types';
import { carName, formatPrice } from '../../../shared/site';
import { ArrowUpRight, Eye, Trash, Upload } from '../../components/icons';
import { api } from '../../lib/api';
import type { ApiError } from '../../lib/api';
import { prepareImage } from '../../lib/image';
import { Confirm, PageHeader, ToastHost, useToast } from './admin-ui';
import { CAR_MODELS_BY_MAKE, CUSTOM_CAR_OPTION, getCarBodyType } from './car-catalog';
import { COMMON_COLOURS, getCarSuggestions } from './car-suggestions';

interface FormState {
  make: string;
  model: string;
  variant: string;
  manufacturingYear: string;
  registrationYear: string;
  price: string;
  priceNegotiable: boolean;
  fuelType: string;
  transmission: string;
  kilometers: string;
  ownership: string;
  color: string;
  registrationState: string;
  engineDetails: string;
  description: string;
  features: string;
  condition: string;
  location: string;
  status: CarStatus;
  featured: boolean;
  showInSoldGallery: boolean;
  seoTitle: string;
  seoDescription: string;
}

const EMPTY: FormState = {
  make: '',
  model: '',
  variant: '',
  manufacturingYear: '',
  registrationYear: '',
  price: '',
  priceNegotiable: false,
  fuelType: '',
  transmission: '',
  kilometers: '',
  ownership: '',
  color: '',
  registrationState: '',
  engineDetails: '',
  description: '',
  features: '',
  condition: '',
  location: 'Tatiri, Baghpat',
  status: 'available',
  featured: false,
  showInSoldGallery: false,
  seoTitle: '',
  seoDescription: '',
};

const CREATE_STEPS = [
  { key: 'vehicle', label: 'Vehicle details' },
  { key: 'specs', label: 'Specifications' },
  { key: 'pricing', label: 'Pricing' },
  { key: 'description', label: 'Description' },
] as const;

const EDIT_STEPS = [...CREATE_STEPS, { key: 'photos', label: 'Photos' }] as const;

const FIELD_STEP_INDEX: Record<string, number> = {
  make: 0,
  model: 0,
  variant: 0,
  manufacturingYear: 0,
  registrationYear: 0,
  condition: 0,
  kilometers: 1,
  ownership: 1,
  fuelType: 1,
  transmission: 1,
  color: 1,
  registrationState: 1,
  engineDetails: 1,
  location: 1,
  price: 2,
  status: 2,
};

type SuggestedField = 'variant' | 'manufacturingYear' | 'registrationYear' | 'color' | 'engineDetails';

const EMPTY_CUSTOM_SUGGESTION_FIELDS: Record<SuggestedField, boolean> = {
  variant: false,
  manufacturingYear: false,
  registrationYear: false,
  color: false,
  engineDetails: false,
};

function getSuggestionSelection(value: string, options: readonly string[] | undefined, isCustom: boolean) {
  return isCustom || (options && value && !options.includes(value)) ? CUSTOM_CAR_OPTION : value;
}

function toForm(car: Car): FormState {
  return {
    make: car.make,
    model: car.model,
    variant: car.variant ?? '',
    manufacturingYear: car.manufacturingYear?.toString() ?? '',
    registrationYear: car.registrationYear?.toString() ?? '',
    price: car.price?.toString() ?? '',
    priceNegotiable: car.priceNegotiable,
    fuelType: car.fuelType ?? '',
    transmission: car.transmission ?? '',
    kilometers: car.kilometers?.toString() ?? '',
    ownership: car.ownership ?? '',
    color: car.color ?? '',
    registrationState: car.registrationState ?? '',
    engineDetails: car.engineDetails ?? '',
    description: car.description ?? '',
    features: car.features.join('\n'),
    condition: car.condition ?? '',
    location: car.location ?? '',
    status: car.status,
    featured: car.featured,
    showInSoldGallery: car.showInSoldGallery,
    seoTitle: car.seoTitle ?? '',
    seoDescription: car.seoDescription ?? '',
  };
}

function getCustomCatalogFields(make: string, model: string) {
  const models = CAR_MODELS_BY_MAKE[make];
  return {
    make: !models,
    model: Boolean(models && !models.includes(model)),
  };
}

export function CarForm() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedStep = searchParams.get('step');
  const steps = isEdit ? EDIT_STEPS : CREATE_STEPS;
  const { toast, showToast } = useToast();

  const [form, setForm] = useState<FormState>(EMPTY);
  const [customMake, setCustomMake] = useState(false);
  const [customModel, setCustomModel] = useState(false);
  const [customSuggestionFields, setCustomSuggestionFields] = useState(EMPTY_CUSTOM_SUGGESTION_FIELDS);
  const [car, setCar] = useState<Car | null>(null);
  const [createdCar, setCreatedCar] = useState<Car | null>(null);
  const [currentStep, setCurrentStep] = useState(0);
  const activeStepRef = useRef<HTMLElement | null>(null);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState(false);
  const [uploading, setUploading] = useState<{ done: number; total: number } | null>(null);
  const [pendingImage, setPendingImage] = useState<{ id: string; url: string } | null>(null);

  useEffect(() => {
    setCurrentStep(isEdit && requestedStep === 'photos' ? EDIT_STEPS.length - 1 : 0);
  }, [id, isEdit, requestedStep]);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setLoading(true);
    api.admin
      .car(id)
      .then((payload) => {
        if (cancelled) return;
        setCar(payload.car);
        setForm(toForm(payload.car));
        const customFields = getCustomCatalogFields(payload.car.make, payload.car.model);
        setCustomMake(customFields.make);
        setCustomModel(customFields.model);
        setCustomSuggestionFields(EMPTY_CUSTOM_SUGGESTION_FIELDS);
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const updateSuggestedField = (field: SuggestedField, value: string) => {
    const isCustom = value === CUSTOM_CAR_OPTION;
    setCustomSuggestionFields((current) => ({ ...current, [field]: isCustom }));
    set(field, isCustom ? '' : value);
  };

  const advanceStep = () => {
    const invalidField = activeStepRef.current?.querySelector<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >(':invalid');
    if (invalidField) {
      invalidField.reportValidity();
      return;
    }
    setError(null);
    setErrors({});
    setCurrentStep((step) => Math.min(step + 1, steps.length - 1));
  };

  const startAnotherCar = () => {
    setCreatedCar(null);
    setCar(null);
    setForm(EMPTY);
    setCustomMake(false);
    setCustomModel(false);
    setCustomSuggestionFields(EMPTY_CUSTOM_SUGGESTION_FIELDS);
    setCurrentStep(0);
    setErrors({});
    setError(null);
  };

  const payload = useMemo(
    () => ({
      make: form.make,
      model: form.model,
      variant: form.variant,
      manufacturingYear: form.manufacturingYear,
      registrationYear: form.registrationYear,
      price: form.price,
      priceNegotiable: form.priceNegotiable,
      fuelType: form.fuelType,
      transmission: form.transmission,
      kilometers: form.kilometers,
      ownership: form.ownership,
      color: form.color,
      bodyType:
        getCarBodyType(form.make, form.model) ??
        (car?.make === form.make && car.model === form.model ? car.bodyType ?? '' : ''),
      registrationState: form.registrationState,
      engineDetails: form.engineDetails,
      description: form.description,
      features: form.features,
      condition: form.condition,
      location: form.location,
      status: form.status,
      featured: form.featured,
      showInSoldGallery: form.showInSoldGallery,
      seoTitle: form.seoTitle,
      seoDescription: form.seoDescription,
      slug: isEdit ? car?.slug ?? '' : '',
    }),
    [car, form, isEdit],
  );

  const save = async (allowDuplicate = false) => {
    setDuplicate(false);
    setSaving(true);
    setError(null);
    setErrors({});
    try {
      if (isEdit && id) {
        const result = await api.admin.updateCar(id, payload);
        setCar(result.car);
        setForm(toForm(result.car));
        const customFields = getCustomCatalogFields(result.car.make, result.car.model);
        setCustomMake(customFields.make);
        setCustomModel(customFields.model);
        showToast('Listing saved');
      } else {
        const result = await api.admin.createCar({ ...payload, allowDuplicate });
        setCar(result.car);
        setCreatedCar(result.car);
      }
    } catch (err) {
      const typed = err as ApiError;
      setError(typed.message);
      setDuplicate(typed.code === 'duplicate');
      setErrors(typed.fields ?? {});
      const firstInvalidField = Object.keys(typed.fields ?? {}).find((field) => field in FIELD_STEP_INDEX);
      if (firstInvalidField) setCurrentStep(FIELD_STEP_INDEX[firstInvalidField]);
    } finally {
      setSaving(false);
    }
  };

  const refreshCar = async () => {
    if (!id) return;
    const fresh = await api.admin.car(id);
    setCar(fresh.car);
  };

  const handleUpload = async (files: FileList | null) => {
    if (!id || !files || files.length === 0) return;
    const list = Array.from(files).slice(0, 12);
    setUploading({ done: 0, total: list.length });
    try {
      const prepared: { file: File; width: number; height: number }[] = [];
      for (const [index, file] of list.entries()) {
        try {
          const image = await prepareImage(file);
          prepared.push(image);
        } catch (err) {
          showToast((err as Error).message, 'error');
        }
        setUploading({ done: index + 1, total: list.length });
      }
      if (prepared.length === 0) return;
      await api.admin.uploadCarImages(
        id,
        prepared.map((item) => item.file),
        prepared.map((item) => ({ width: item.width, height: item.height })),
      );
      await refreshCar();
      showToast(`${prepared.length} photo${prepared.length === 1 ? '' : 's'} uploaded`);
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setUploading(null);
    }
  };

  const reorder = async (order: string[]) => {
    if (!id) return;
    try {
      await api.admin.reorderImages(id, order);
      await refreshCar();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const makePrimary = async (imageId: string) => {
    if (!id) return;
    try {
      await api.admin.setPrimaryImage(id, imageId);
      await refreshCar();
      showToast('Primary photo updated');
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const deleteImage = async () => {
    if (!pendingImage) return;
    try {
      await api.admin.deleteImage(pendingImage.id);
      await refreshCar();
      showToast('Photo deleted');
      setPendingImage(null);
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  if (loading) {
    return <p className="admin-empty">Loading listing…</p>;
  }

  if (error && !car && isEdit) {
    return (
      <div className="stack">
        <div className="alert alert--error">{error}</div>
        <Link className="btn btn--ghost btn--sm" to="/admin/cars">
          Back to cars
        </Link>
      </div>
    );
  }

  if (createdCar) {
    return (
      <>
        <PageHeader
          title="Car added successfully"
          subtitle="Your listing is saved. Choose what you would like to do next."
        />
        <div className="stack">
          <div className="alert alert--success" role="status">
            {carName(createdCar)} is now in your inventory.
          </div>
          <section className="form-section">
            <header>
              <h2>What would you like to do next?</h2>
              <p>You can add photos now, create another listing, or return to your inventory.</p>
            </header>
            <div className="car-form__success-actions">
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={() => {
                  setCreatedCar(null);
                  navigate(`/admin/cars/${createdCar.id}?step=photos`, { replace: true });
                }}
              >
                <Upload size={15} /> Upload photos
              </button>
              <button type="button" className="btn btn--ghost btn--sm" onClick={startAnotherCar}>
                Add another car
              </button>
              <a
                className="btn btn--ghost btn--sm"
                href={`/cars/${createdCar.slug}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Eye size={15} /> Preview listing
              </a>
              <Link className="btn btn--ghost btn--sm" to="/admin/cars">
                Return to inventory
              </Link>
            </div>
          </section>
        </div>
        <ToastHost toast={toast} />
      </>
    );
  }

  const images = car?.images ?? [];
  const knownModels = customMake ? undefined : CAR_MODELS_BY_MAKE[form.make];
  const makeSelection = customMake || (form.make && !CAR_MODELS_BY_MAKE[form.make])
    ? CUSTOM_CAR_OPTION
    : form.make;
  const modelSelection = knownModels?.includes(form.model)
    ? form.model
    : customModel || form.model
      ? CUSTOM_CAR_OPTION
      : '';
  const carSuggestions = getCarSuggestions(form.make, form.model);
  const variantSelection = getSuggestionSelection(
    form.variant,
    carSuggestions?.variants,
    customSuggestionFields.variant,
  );
  const manufacturingYearSelection = getSuggestionSelection(
    form.manufacturingYear,
    carSuggestions?.years,
    customSuggestionFields.manufacturingYear,
  );
  const registrationYearSelection = getSuggestionSelection(
    form.registrationYear,
    carSuggestions?.years,
    customSuggestionFields.registrationYear,
  );
  const colorSelection = getSuggestionSelection(form.color, COMMON_COLOURS, customSuggestionFields.color);
  const engineSelection = getSuggestionSelection(
    form.engineDetails,
    carSuggestions?.engines,
    customSuggestionFields.engineDetails,
  );
  const stepIndex = Math.min(currentStep, steps.length - 1);
  const photoSection = (
    <section
      className="form-section"
      hidden={stepIndex !== EDIT_STEPS.length - 1}
      ref={stepIndex === EDIT_STEPS.length - 1 ? activeStepRef : null}
    >
      <header>
        <h2>Photos</h2>
        <p>The first photo is used on cards, social previews and the listing header.</p>
      </header>

      <label className="upload-drop">
        <Upload size={22} />
        <span>
          {uploading
            ? `Optimising ${uploading.done} of ${uploading.total}…`
            : 'Choose photos (JPEG, PNG, WebP or AVIF)'}
        </span>
        <span className="field__hint">Up to 12 at a time · resized and compressed before upload</span>
        <input
          type="file"
          accept="image/*"
          multiple
          onChange={(event) => {
            void handleUpload(event.target.files);
            event.target.value = '';
          }}
        />
      </label>

      {uploading ? (
        <div className="upload-progress">
          <div
            className="upload-progress__bar"
            style={{ width: `${(uploading.done / uploading.total) * 100}%` }}
          />
        </div>
      ) : null}

      {images.length === 0 ? (
        <p className="admin-help">No photos yet. Listings without photos show a neutral placeholder.</p>
      ) : (
        <div className="image-grid">
          {images.map((image, index) => (
            <div className="image-tile" key={image.id}>
              <img src={image.url} alt={image.alt} loading="lazy" />
              {index === 0 ? <span className="image-tile__tag">Primary</span> : null}
              <div className="image-tile__actions">
                {index > 0 ? (
                  <button
                    type="button"
                    className="icon-btn icon-btn--sm"
                    title="Move earlier"
                    aria-label="Move photo earlier"
                    onClick={() => {
                      const order = images.map((item) => item.id);
                      [order[index - 1], order[index]] = [order[index], order[index - 1]];
                      void reorder(order);
                    }}
                  >
                    ←
                  </button>
                ) : null}
                {index < images.length - 1 ? (
                  <button
                    type="button"
                    className="icon-btn icon-btn--sm"
                    title="Move later"
                    aria-label="Move photo later"
                    onClick={() => {
                      const order = images.map((item) => item.id);
                      [order[index + 1], order[index]] = [order[index], order[index + 1]];
                      void reorder(order);
                    }}
                  >
                    →
                  </button>
                ) : null}
                {index > 0 ? (
                  <button
                    type="button"
                    className="icon-btn icon-btn--sm"
                    title="Set as primary"
                    aria-label="Set as primary photo"
                    onClick={() => void makePrimary(image.id)}
                  >
                    ★
                  </button>
                ) : null}
                <button
                  type="button"
                  className="icon-btn icon-btn--sm"
                  title="Delete photo"
                  aria-label="Delete photo"
                  onClick={() => setPendingImage({ id: image.id, url: image.url })}
                >
                  <Trash size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );

  return (
    <>
      <PageHeader
        title={isEdit ? `Edit ${car ? carName(car) : 'listing'}` : 'Add a car'}
        subtitle={
          isEdit
            ? 'Changes go live as soon as you save.'
            : 'Complete each step, then add photos or another listing.'
        }
        actions={
          <>
            {car ? (
              <a
                className="btn btn--ghost btn--sm"
                href={`/cars/${car.slug}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Eye size={15} /> Preview
              </a>
            ) : null}
            <Link className="btn btn--ghost btn--sm" to="/admin/cars">
              Back
            </Link>
          </>
        }
      />

      {error ? (
        <div className="alert alert--error" role="alert">
          {error}
          {duplicate ? (
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => void save(true)} disabled={saving}>
              Add it anyway
            </button>
          ) : null}
        </div>
      ) : null}

      {/* A new car is filled in step by step; an existing one can be saved from any step. */}
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (!isEdit && currentStep < steps.length - 1) advanceStep();
          else void save();
        }}
        className="admin-split admin-split--car-form"
      >
        <div className="stack" style={{ gap: 16 }}>
          <div className="car-form__progress">
            <div className="car-form__progress-label" aria-live="polite">
              <span>Step {stepIndex + 1} of {steps.length}</span>
              <strong>{steps[stepIndex].label}</strong>
            </div>
            <div
              className="car-form__progress-track"
              role="progressbar"
              aria-label={`Step ${stepIndex + 1} of ${steps.length}: ${steps[stepIndex].label}`}
              aria-valuemin={1}
              aria-valuemax={steps.length}
              aria-valuenow={stepIndex + 1}
            >
              <span style={{ width: `${((stepIndex + 1) / steps.length) * 100}%` }} />
            </div>
          </div>

          <section
            className="form-section"
            hidden={stepIndex !== 0}
            ref={stepIndex === 0 ? activeStepRef : null}
          >
            <header>
              <h2>Vehicle details</h2>
              <p>Make and model are required. The rest can be added if known.</p>
            </header>
            <div className="form-grid form-grid--2">
              <div className="field">
                <label htmlFor="make">Make *</label>
                <select
                  id="make"
                  className="select"
                  value={makeSelection}
                  onChange={(event) => {
                    const selectedMake = event.target.value;
                    if (selectedMake === CUSTOM_CAR_OPTION) {
                      setCustomMake(true);
                      setCustomModel(false);
                      setForm((current) => ({ ...current, make: '', model: '' }));
                    } else {
                      setCustomMake(false);
                      setCustomModel(false);
                      setForm((current) => ({ ...current, make: selectedMake, model: '' }));
                    }
                  }}
                  required
                  aria-invalid={Boolean(errors.make)}
                >
                  <option value="">Choose a make</option>
                  {Object.keys(CAR_MODELS_BY_MAKE).map((make) => (
                    <option key={make} value={make}>
                      {make}
                    </option>
                  ))}
                  <option value={CUSTOM_CAR_OPTION}>Other (enter manually)</option>
                </select>
                {makeSelection === CUSTOM_CAR_OPTION ? (
                  <input
                    id="customMake"
                    className="input"
                    value={form.make}
                    onChange={(event) => set('make', event.target.value)}
                    placeholder="Enter make"
                    required
                    aria-label="Custom make"
                    aria-invalid={Boolean(errors.make)}
                  />
                ) : null}
                <span className="field__hint">Common makes and models seen in Tier-2 markets; prices vary by year and variant.</span>
                {errors.make ? <span className="field__error">{errors.make}</span> : null}
              </div>
              <div className="field">
                <label htmlFor="model">Model *</label>
                {knownModels ? (
                  <>
                    <select
                      id="model"
                      className="select"
                      value={modelSelection}
                      onChange={(event) => {
                        const selectedModel = event.target.value;
                        if (selectedModel === CUSTOM_CAR_OPTION) {
                          setCustomModel(true);
                          set('model', '');
                        } else {
                          setCustomModel(false);
                          set('model', selectedModel);
                        }
                      }}
                      required
                      aria-invalid={Boolean(errors.model)}
                    >
                      <option value="">Choose a model</option>
                      {knownModels.map((model) => (
                        <option key={model} value={model}>
                          {model}
                        </option>
                      ))}
                      <option value={CUSTOM_CAR_OPTION}>Other (enter manually)</option>
                    </select>
                    {modelSelection === CUSTOM_CAR_OPTION ? (
                      <input
                        id="customModel"
                        className="input"
                        value={form.model}
                        onChange={(event) => set('model', event.target.value)}
                        placeholder="Enter model"
                        required
                        aria-label="Custom model"
                        aria-invalid={Boolean(errors.model)}
                      />
                    ) : null}
                  </>
                ) : (
                  <input
                    id="model"
                    className="input"
                    value={form.model}
                    onChange={(event) => set('model', event.target.value)}
                    placeholder={form.make ? 'Enter model' : 'Choose a make or enter a model'}
                    required
                    aria-invalid={Boolean(errors.model)}
                  />
                )}
                {errors.model ? <span className="field__error">{errors.model}</span> : null}
              </div>
              <div className="field">
                <label htmlFor="variant">Variant</label>
                {carSuggestions ? (
                  <>
                    <select
                      id="variant"
                      className="select"
                      value={variantSelection}
                      onChange={(event) => updateSuggestedField('variant', event.target.value)}
                    >
                      <option value="">Not specified</option>
                      {carSuggestions.variants.map((variant) => (
                        <option key={variant} value={variant}>
                          {variant}
                        </option>
                      ))}
                      <option value={CUSTOM_CAR_OPTION}>Other (enter manually)</option>
                    </select>
                    {variantSelection === CUSTOM_CAR_OPTION ? (
                      <input
                        id="customVariant"
                        className="input"
                        value={form.variant}
                        onChange={(event) => set('variant', event.target.value)}
                        placeholder="Enter variant"
                        aria-label="Custom variant"
                      />
                    ) : null}
                  </>
                ) : (
                  <input
                    id="variant"
                    className="input"
                    value={form.variant}
                    onChange={(event) => set('variant', event.target.value)}
                    placeholder="SX 1.5 Diesel"
                  />
                )}
                <span className="field__hint">Suggestions depend on model; verify the exact trim from the vehicle documents.</span>
              </div>
              <div className="field">
                <label htmlFor="condition">Condition</label>
                <select
                  id="condition"
                  className="select"
                  value={form.condition}
                  onChange={(event) => set('condition', event.target.value)}
                >
                  <option value="">Not specified</option>
                  {CONDITIONS.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
                {errors.condition ? <span className="field__error">{errors.condition}</span> : null}
              </div>
              <div className="field">
                <label htmlFor="manufacturingYear">Manufacturing year</label>
                {carSuggestions ? (
                  <>
                    <select
                      id="manufacturingYear"
                      className="select"
                      value={manufacturingYearSelection}
                      onChange={(event) => updateSuggestedField('manufacturingYear', event.target.value)}
                      aria-invalid={Boolean(errors.manufacturingYear)}
                    >
                      <option value="">Not specified</option>
                      {carSuggestions.years.map((year) => (
                        <option key={year} value={year}>
                          {year}
                        </option>
                      ))}
                      <option value={CUSTOM_CAR_OPTION}>Other (enter manually)</option>
                    </select>
                    {manufacturingYearSelection === CUSTOM_CAR_OPTION ? (
                      <input
                        id="customManufacturingYear"
                        className="input"
                        inputMode="numeric"
                        value={form.manufacturingYear}
                        onChange={(event) =>
                          set('manufacturingYear', event.target.value.replace(/\D/g, '').slice(0, 4))
                        }
                        placeholder="Enter manufacturing year"
                        aria-label="Custom manufacturing year"
                        aria-invalid={Boolean(errors.manufacturingYear)}
                      />
                    ) : null}
                  </>
                ) : (
                  <input
                    id="manufacturingYear"
                    className="input"
                    inputMode="numeric"
                    value={form.manufacturingYear}
                    onChange={(event) => set('manufacturingYear', event.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="2021"
                    aria-invalid={Boolean(errors.manufacturingYear)}
                  />
                )}
                {errors.manufacturingYear ? (
                  <span className="field__error">{errors.manufacturingYear}</span>
                ) : null}
              </div>
              <div className="field">
                <label htmlFor="registrationYear">Registration year</label>
                {carSuggestions ? (
                  <>
                    <select
                      id="registrationYear"
                      className="select"
                      value={registrationYearSelection}
                      onChange={(event) => updateSuggestedField('registrationYear', event.target.value)}
                      aria-invalid={Boolean(errors.registrationYear)}
                    >
                      <option value="">Not specified</option>
                      {carSuggestions.years.map((year) => (
                        <option key={year} value={year}>
                          {year}
                        </option>
                      ))}
                      <option value={CUSTOM_CAR_OPTION}>Other (enter manually)</option>
                    </select>
                    {registrationYearSelection === CUSTOM_CAR_OPTION ? (
                      <input
                        id="customRegistrationYear"
                        className="input"
                        inputMode="numeric"
                        value={form.registrationYear}
                        onChange={(event) =>
                          set('registrationYear', event.target.value.replace(/\D/g, '').slice(0, 4))
                        }
                        placeholder="Enter registration year"
                        aria-label="Custom registration year"
                        aria-invalid={Boolean(errors.registrationYear)}
                      />
                    ) : null}
                  </>
                ) : (
                  <input
                    id="registrationYear"
                    className="input"
                    inputMode="numeric"
                    value={form.registrationYear}
                    onChange={(event) => set('registrationYear', event.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="2022"
                    aria-invalid={Boolean(errors.registrationYear)}
                  />
                )}
                {errors.registrationYear ? (
                  <span className="field__error">{errors.registrationYear}</span>
                ) : null}
              </div>
            </div>
          </section>

          <section
            className="form-section"
            hidden={stepIndex !== 1}
            ref={stepIndex === 1 ? activeStepRef : null}
          >
            <header>
              <h2>Specifications</h2>
              <p>Add details that help buyers compare vehicles.</p>
            </header>
            <div className="form-grid form-grid--2">
              <div className="field">
                <label htmlFor="kilometers">Kilometres driven</label>
                <input
                  id="kilometers"
                  className="input"
                  inputMode="numeric"
                  value={form.kilometers}
                  onChange={(event) => set('kilometers', event.target.value.replace(/\D/g, '').slice(0, 7))}
                  placeholder="42000"
                  aria-invalid={Boolean(errors.kilometers)}
                />
                {errors.kilometers ? <span className="field__error">{errors.kilometers}</span> : null}
              </div>
              <div className="field">
                <label htmlFor="ownership">Ownership</label>
                <select
                  id="ownership"
                  className="select"
                  value={form.ownership}
                  onChange={(event) => set('ownership', event.target.value)}
                >
                  <option value="">Not specified</option>
                  {OWNERSHIP_OPTIONS.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
                {errors.ownership ? <span className="field__error">{errors.ownership}</span> : null}
              </div>
              <div className="field">
                <label htmlFor="fuelType">Fuel type</label>
                <select
                  id="fuelType"
                  className="select"
                  value={form.fuelType}
                  onChange={(event) => set('fuelType', event.target.value)}
                >
                  <option value="">Not specified</option>
                  {FUEL_TYPES.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
                {errors.fuelType ? <span className="field__error">{errors.fuelType}</span> : null}
              </div>
              <div className="field">
                <label htmlFor="transmission">Transmission</label>
                <select
                  id="transmission"
                  className="select"
                  value={form.transmission}
                  onChange={(event) => set('transmission', event.target.value)}
                >
                  <option value="">Not specified</option>
                  {TRANSMISSIONS.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
                {errors.transmission ? <span className="field__error">{errors.transmission}</span> : null}
              </div>
              <div className="field">
                <label htmlFor="color">Colour</label>
                <select
                  id="color"
                  className="select"
                  value={colorSelection}
                  onChange={(event) => updateSuggestedField('color', event.target.value)}
                >
                  <option value="">Not specified</option>
                  {COMMON_COLOURS.map((colour) => (
                    <option key={colour} value={colour}>
                      {colour}
                    </option>
                  ))}
                  <option value={CUSTOM_CAR_OPTION}>Other (enter manually)</option>
                </select>
                {colorSelection === CUSTOM_CAR_OPTION ? (
                  <input
                    id="customColor"
                    className="input"
                    value={form.color}
                    onChange={(event) => set('color', event.target.value)}
                    placeholder="Enter colour"
                    aria-label="Custom colour"
                  />
                ) : null}
              </div>
              <div className="field">
                <label htmlFor="registrationState">Registration state</label>
                <input
                  id="registrationState"
                  className="input"
                  value={form.registrationState}
                  onChange={(event) => set('registrationState', event.target.value)}
                  placeholder="Uttar Pradesh"
                />
                <span className="field__hint">A plate code such as UP17 is saved as the state name.</span>
              </div>
              <div className="field">
                <label htmlFor="engineDetails">Engine details</label>
                {carSuggestions ? (
                  <>
                    <select
                      id="engineDetails"
                      className="select"
                      value={engineSelection}
                      onChange={(event) => updateSuggestedField('engineDetails', event.target.value)}
                    >
                      <option value="">Not specified</option>
                      {carSuggestions.engines.map((engine) => (
                        <option key={engine} value={engine}>
                          {engine}
                        </option>
                      ))}
                      <option value={CUSTOM_CAR_OPTION}>Other (enter manually)</option>
                    </select>
                    {engineSelection === CUSTOM_CAR_OPTION ? (
                      <input
                        id="customEngineDetails"
                        className="input"
                        value={form.engineDetails}
                        onChange={(event) => set('engineDetails', event.target.value)}
                        placeholder="Enter engine details"
                        aria-label="Custom engine details"
                      />
                    ) : null}
                  </>
                ) : (
                  <input
                    id="engineDetails"
                    className="input"
                    value={form.engineDetails}
                    onChange={(event) => set('engineDetails', event.target.value)}
                    placeholder="1493 cc diesel"
                  />
                )}
              </div>
              <div className="field">
                <label htmlFor="location">Location shown on listing</label>
                <input
                  id="location"
                  className="input"
                  value={form.location}
                  onChange={(event) => set('location', event.target.value)}
                  placeholder="Tatiri, Baghpat"
                />
              </div>
            </div>
          </section>

          <section
            className="form-section"
            hidden={stepIndex !== 2}
            ref={stepIndex === 2 ? activeStepRef : null}
          >
            <header>
              <h2>Pricing &amp; availability</h2>
              <p>Sold and inactive cars are removed from the available inventory automatically.</p>
            </header>
            <div className="form-grid form-grid--2">
              <div className="field">
                <label htmlFor="price">Asking price (₹)</label>
                <input
                  id="price"
                  className="input"
                  inputMode="numeric"
                  value={form.price}
                  onChange={(event) => set('price', event.target.value.replace(/\D/g, '').slice(0, 9))}
                  placeholder="725000"
                  aria-invalid={Boolean(errors.price)}
                />
                <span className="field__hint">
                  {form.price ? `Displays as ${formatPrice(Number(form.price))}` : 'Leave blank to show “Price on request”.'}
                </span>
                {errors.price ? <span className="field__error">{errors.price}</span> : null}
              </div>
              <div className="field">
                <label htmlFor="status">Availability</label>
                <select
                  id="status"
                  className="select"
                  value={form.status}
                  onChange={(event) => set('status', event.target.value as CarStatus)}
                >
                  {CAR_STATUSES.map((value) => (
                    <option key={value} value={value}>
                      {STATUS_LABELS[value]}
                    </option>
                  ))}
                </select>
              </div>
              <label className="switch">
                <input
                  type="checkbox"
                  checked={form.priceNegotiable}
                  onChange={(event) => set('priceNegotiable', event.target.checked)}
                />
                <span className="switch__track" />
                <span>Show “negotiable” on the listing</span>
              </label>
              <label className="switch">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(event) => set('featured', event.target.checked)}
                />
                <span className="switch__track" />
                <span>Feature on the homepage</span>
              </label>
              <label className="switch">
                <input
                  type="checkbox"
                  checked={form.showInSoldGallery}
                  onChange={(event) => set('showInSoldGallery', event.target.checked)}
                />
                <span className="switch__track" />
                <span>Show in the Sold Cars gallery once sold</span>
              </label>
            </div>
          </section>

          <section
            className="form-section"
            hidden={stepIndex !== 3}
            ref={stepIndex === 3 ? activeStepRef : null}
          >
            <header>
              <h2>Description &amp; features</h2>
              <p>Write what you would tell a customer standing next to the car.</p>
            </header>
            <div className="field">
              <label htmlFor="description">Description</label>
              <textarea
                id="description"
                className="textarea"
                rows={6}
                value={form.description}
                onChange={(event) => set('description', event.target.value)}
                placeholder="Single owner, regularly serviced, new tyres…"
                maxLength={4000}
              />
            </div>
            <div className="field">
              <label htmlFor="features">Features (one per line)</label>
              <textarea
                id="features"
                className="textarea"
                rows={5}
                value={form.features}
                onChange={(event) => set('features', event.target.value)}
                placeholder={'Air conditioning\nPower windows\nReverse camera'}
              />
            </div>
            <div className="field">
              <label htmlFor="seoTitle">Search title (optional)</label>
              <input
                id="seoTitle"
                className="input"
                value={form.seoTitle}
                onChange={(event) => set('seoTitle', event.target.value)}
                placeholder="Written automatically from the car details"
                maxLength={90}
              />
            </div>
            <div className="field">
              <label htmlFor="seoDescription">Search description (optional)</label>
              <textarea
                id="seoDescription"
                className="textarea"
                rows={3}
                value={form.seoDescription}
                onChange={(event) => set('seoDescription', event.target.value)}
                placeholder="Written automatically from the car details"
                maxLength={200}
              />
              <span className="field__hint">What Google and WhatsApp previews show. Leave both blank unless you want your own wording.</span>
            </div>
          </section>

          {isEdit && stepIndex === EDIT_STEPS.length - 1 ? photoSection : null}

          <div className="form-footer">
            <span className="form-footer__meta">
              {car ? `Last updated ${new Date(car.updatedAt).toLocaleString('en-IN')}` : 'Not saved yet'}
            </span>
            <Link className="btn btn--ghost btn--sm" to="/admin/cars">
              Cancel
            </Link>
            {stepIndex > 0 ? (
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => setCurrentStep((step) => Math.max(step - 1, 0))}
              >
                Back
              </button>
            ) : null}
            {stepIndex < steps.length - 1 ? (
              <button
                type="button"
                className={`btn btn--sm ${isEdit ? 'btn--ghost' : 'btn--primary'}`}
                onClick={advanceStep}
              >
                Next
              </button>
            ) : null}
            {isEdit || stepIndex === steps.length - 1 ? (
              <button type="submit" className="btn btn--primary btn--sm" disabled={saving}>
                {saving ? <span className="spinner" /> : null}
                {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create listing'}
              </button>
            ) : null}
          </div>
        </div>

        <div className="stack" style={{ gap: 16 }}>
          <section className="card">
            <div className="card__head">
              <h2>Live preview</h2>
              {car ? (
                <a
                  className="link-arrow"
                  href={`/cars/${car.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ fontSize: '0.78rem' }}
                >
                  Open page <ArrowUpRight size={14} />
                </a>
              ) : null}
            </div>
            <div className="card__body">
              <div className="preview-card">
                {images[0] ? <img src={images[0].url} alt="" /> : <div className="skeleton" style={{ aspectRatio: '4 / 3' }} />}
                <div className="preview-card__body">
                  <strong>
                    {form.make || 'Make'} {form.model || 'Model'}
                  </strong>
                  <span>{form.variant || 'Variant not set'}</span>
                  <span>{formatPrice(form.price ? Number(form.price) : null)}</span>
                  <span>
                    {[form.registrationYear, form.fuelType, form.transmission].filter(Boolean).join(' · ') || '—'}
                  </span>
                  <span className={`badge badge--${form.status}`} style={{ justifySelf: 'start' }}>
                    {STATUS_LABELS[form.status]}
                  </span>
                </div>
              </div>
            </div>
          </section>
        </div>
      </form>

      <Confirm
        open={Boolean(pendingImage)}
        title="Delete this photo?"
        confirmLabel="Delete photo"
        onCancel={() => setPendingImage(null)}
        onConfirm={() => void deleteImage()}
      >
        The photo will be removed from storage and from this listing.
      </Confirm>

      <ToastHost toast={toast} />
    </>
  );
}
