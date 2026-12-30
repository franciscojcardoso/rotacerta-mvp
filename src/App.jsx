import { useEffect, useMemo, useState } from 'react';
import {
  Accordion,
  Alert,
  Badge,
  Button,
  ButtonGroup,
  Card,
  Col,
  Container,
  Form,
  InputGroup,
  ListGroup,
  Modal,
  Nav,
  Navbar,
  ProgressBar,
  Row,
  Toast,
  ToastContainer
} from 'react-bootstrap';
import { seedOffers, transferOffers } from './data.js';

const storageKeys = {
  offers: 'rotacerta-demo-offers',
  favorites: 'rotacerta-demo-favorites',
  alerts: 'rotacerta-demo-alerts',
  plan: 'rotacerta-demo-plan',
  theme: 'rotacerta-demo-theme',
  largeText: 'rotacerta-demo-large-text'
};

const navigationItems = [
  { key: 'offers', label: 'Passagens', icon: 'bi-airplane' },
  { key: 'miles', label: 'Milhas', icon: 'bi-stars' },
  { key: 'alerts', label: 'Alertas', icon: 'bi-bell' },
  { key: 'calculator', label: 'Calculadora', icon: 'bi-calculator' },
  { key: 'admin', label: 'Curadoria', icon: 'bi-sliders' }
];

const quickFilters = [
  { key: 'all', label: 'Todas' },
  { key: 'international', label: 'Internacionais' },
  { key: 'national', label: 'Nacionais' },
  { key: 'miles', label: 'Com milhas' },
  { key: 'favorites', label: 'Favoritas' }
];

function readStoredValue(storageKey, fallbackValue) {
  try {
    const storedValue = localStorage.getItem(storageKey);
    return storedValue === null ? fallbackValue : JSON.parse(storedValue);
  } catch {
    return fallbackValue;
  }
}

function saveStoredValue(storageKey, value) {
  localStorage.setItem(storageKey, JSON.stringify(value));
}

function formatCurrency(value) {
  return Number(value || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  });
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString('pt-BR');
}

function calculateEquivalentCost(offer) {
  if (offer.miles === 0) {
    return offer.cashPrice;
  }
  return (offer.miles / 1000) * offer.mileCost + offer.fees;
}

function createVerdict(offer) {
  const equivalentCost = calculateEquivalentCost(offer);
  if (offer.miles === 0) {
    return {
      variant: 'secondary',
      text: 'Oferta em dinheiro. Compare datas, bagagem e flexibilidade antes de comprar.'
    };
  }
  if (equivalentCost < offer.cashPrice * 0.85) {
    return {
      variant: 'success',
      text: 'Milhas compensam bem neste cenário, considerando o custo estimado do milheiro.'
    };
  }
  if (equivalentCost <= offer.cashPrice) {
    return {
      variant: 'warning',
      text: 'Milhas ficam perto do preço em dinheiro. Vale conferir validade e flexibilidade.'
    };
  }
  return {
    variant: 'danger',
    text: 'Dinheiro parece melhor neste cenário. Guarde as milhas para outra emissão.'
  };
}

function countMatchingOffers(alertRule, offers) {
  return offers.filter((offer) => {
    const destinationSearchText = `${offer.destinationCity} ${offer.destinationCode} ${offer.region}`.toLowerCase();
    const destinationRule = alertRule.destination.trim().toLowerCase();

    if (alertRule.origin !== '' && offer.originCode !== alertRule.origin) return false;
    if (destinationRule !== '' && destinationRule !== 'qualquer destino' && !destinationSearchText.includes(destinationRule)) return false;
    if (alertRule.program !== '' && offer.program !== alertRule.program) return false;
    if (alertRule.maximumPrice > 0 && offer.cashPrice > alertRule.maximumPrice) return false;
    if (alertRule.maximumMiles > 0 && (offer.miles === 0 || offer.miles > alertRule.maximumMiles)) return false;
    return true;
  }).length;
}

export default function App() {
  const [activeTab, setActiveTab] = useState('offers');
  const [offers, setOffers] = useState(() => readStoredValue(storageKeys.offers, seedOffers));
  const [favoriteOfferIds, setFavoriteOfferIds] = useState(() => readStoredValue(storageKeys.favorites, []));
  const [alerts, setAlerts] = useState(() => readStoredValue(storageKeys.alerts, []));
  const [plan, setPlan] = useState(() => localStorage.getItem(storageKeys.plan) || 'free');
  const [theme, setTheme] = useState(() => localStorage.getItem(storageKeys.theme) || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  const [largeText, setLargeText] = useState(() => readStoredValue(storageKeys.largeText, false));
  const [filters, setFilters] = useState({
    origin: '',
    destination: '',
    program: '',
    maximumPrice: '',
    sort: 'score',
    quick: 'all'
  });
  const [modalState, setModalState] = useState({ show: false, title: '', offer: null, help: false });
  const [toastState, setToastState] = useState({ show: false, message: '', actionLabel: '', action: null });
  const [alertForm, setAlertForm] = useState({
    origin: 'FOR',
    destination: '',
    program: '',
    maximumPrice: '',
    maximumMiles: '',
    channel: 'Telegram'
  });
  const [alertError, setAlertError] = useState('');
  const [calculatorForm, setCalculatorForm] = useState({
    cashPrice: '1899',
    miles: '62000',
    fees: '214',
    mileCost: '18'
  });
  const [calculatorError, setCalculatorError] = useState('');
  const [calculatorResult, setCalculatorResult] = useState(null);
  const [adminForm, setAdminForm] = useState({
    originCity: 'Fortaleza',
    originCode: 'FOR',
    destinationCity: '',
    destinationCode: '',
    program: 'Smiles',
    airline: '',
    cashPrice: '',
    miles: '0',
    fees: '0',
    travelPeriod: '',
    note: ''
  });
  const [adminError, setAdminError] = useState('');

  useEffect(() => {
    document.documentElement.setAttribute('data-bs-theme', theme);
    localStorage.setItem(storageKeys.theme, theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem(storageKeys.plan, plan);
  }, [plan]);

  useEffect(() => {
    saveStoredValue(storageKeys.largeText, largeText);
  }, [largeText]);

  useEffect(() => {
    function handleKeyboardShortcut(keyboardEvent) {
      const activeElement = document.activeElement;
      const userIsTyping = activeElement !== null && ['INPUT', 'SELECT', 'TEXTAREA'].includes(activeElement.tagName);
      if (keyboardEvent.key === '/' && !userIsTyping) {
        keyboardEvent.preventDefault();
        setActiveTab('offers');
        window.setTimeout(() => document.querySelector('#destination-search')?.focus(), 0);
      }
    }
    document.addEventListener('keydown', handleKeyboardShortcut);
    return () => document.removeEventListener('keydown', handleKeyboardShortcut);
  }, []);

  function showToast(message, actionLabel = '', action = null) {
    setToastState({ show: true, message, actionLabel, action });
  }

  const filteredOffers = useMemo(() => {
    const destinationSearch = filters.destination.trim().toLowerCase();
    const maximumPrice = Number(filters.maximumPrice || 0);

    const visibleOffers = offers.filter((offer) => {
      const destinationSearchText = `${offer.destinationCity} ${offer.destinationCode} ${offer.region}`.toLowerCase();
      if (filters.origin !== '' && offer.originCode !== filters.origin) return false;
      if (destinationSearch !== '' && !destinationSearchText.includes(destinationSearch)) return false;
      if (filters.program !== '' && offer.program !== filters.program) return false;
      if (maximumPrice > 0 && offer.cashPrice > maximumPrice) return false;
      if (filters.quick === 'international' && !offer.international) return false;
      if (filters.quick === 'national' && offer.international) return false;
      if (filters.quick === 'miles' && offer.miles === 0) return false;
      if (filters.quick === 'favorites' && !favoriteOfferIds.includes(offer.id)) return false;
      return true;
    });

    return visibleOffers.sort((firstOffer, secondOffer) => {
      if (filters.sort === 'cash') return firstOffer.cashPrice - secondOffer.cashPrice;
      if (filters.sort === 'miles') {
        const firstMiles = firstOffer.miles === 0 ? Number.MAX_SAFE_INTEGER : firstOffer.miles;
        const secondMiles = secondOffer.miles === 0 ? Number.MAX_SAFE_INTEGER : secondOffer.miles;
        return firstMiles - secondMiles;
      }
      return secondOffer.score - firstOffer.score;
    });
  }, [offers, filters, favoriteOfferIds]);

  const activeFilterDescriptions = useMemo(() => {
    const descriptions = [];
    if (filters.origin !== '') descriptions.push(`origem ${filters.origin}`);
    if (filters.destination.trim() !== '') descriptions.push(`busca “${filters.destination.trim()}”`);
    if (filters.program !== '') descriptions.push(filters.program);
    if (Number(filters.maximumPrice || 0) > 0) descriptions.push(`até ${formatCurrency(filters.maximumPrice)}`);
    if (filters.quick !== 'all') {
      descriptions.push(quickFilters.find((quickFilter) => quickFilter.key === filters.quick)?.label.toLowerCase());
    }
    return descriptions;
  }, [filters]);

  function updateFilter(fieldName, fieldValue) {
    setFilters((currentFilters) => ({ ...currentFilters, [fieldName]: fieldValue }));
  }

  function clearFilters() {
    setFilters({
      origin: '',
      destination: '',
      program: '',
      maximumPrice: '',
      sort: 'score',
      quick: 'all'
    });
    showToast('Filtros limpos.');
  }

  function toggleFavorite(offerId) {
    const offerWasFavorite = favoriteOfferIds.includes(offerId);
    const nextFavoriteOfferIds = offerWasFavorite
      ? favoriteOfferIds.filter((favoriteOfferId) => favoriteOfferId !== offerId)
      : [...favoriteOfferIds, offerId];

    setFavoriteOfferIds(nextFavoriteOfferIds);
    saveStoredValue(storageKeys.favorites, nextFavoriteOfferIds);
    showToast(
      offerWasFavorite ? 'Oferta removida dos favoritos.' : 'Oferta salva nos favoritos.',
      'Desfazer',
      () => {
        setFavoriteOfferIds(favoriteOfferIds);
        saveStoredValue(storageKeys.favorites, favoriteOfferIds);
      }
    );
  }

  function prepareAlertFromOffer(offer) {
    setAlertForm({
      origin: offer.originCode,
      destination: offer.destinationCity,
      program: offer.program,
      maximumPrice: String(offer.cashPrice),
      maximumMiles: offer.miles === 0 ? '' : String(offer.miles),
      channel: 'Telegram'
    });
    setActiveTab('alerts');
    showToast('Alerta preenchido a partir da oferta.');
  }

  function handleAlertSubmit(submitEvent) {
    submitEvent.preventDefault();
    const newAlertRule = {
      id: `alert-${Date.now()}`,
      origin: alertForm.origin,
      destination: alertForm.destination.trim(),
      program: alertForm.program,
      maximumPrice: Number(alertForm.maximumPrice || 0),
      maximumMiles: Number(alertForm.maximumMiles || 0),
      channel: alertForm.channel
    };

    if (newAlertRule.destination === '' && newAlertRule.maximumPrice === 0 && newAlertRule.maximumMiles === 0) {
      setAlertError('Informe um destino ou um teto em dinheiro ou milhas para o alerta ter uma regra clara.');
      return;
    }
    if (newAlertRule.maximumPrice < 0 || newAlertRule.maximumMiles < 0) {
      setAlertError('Os tetos do alerta precisam ser valores positivos.');
      return;
    }

    const nextAlerts = [newAlertRule, ...alerts];
    setAlertError('');
    setAlerts(nextAlerts);
    saveStoredValue(storageKeys.alerts, nextAlerts);
    showToast('Alerta salvo neste navegador.');
  }

  function deleteAlert(alertId) {
    const deletedAlertIndex = alerts.findIndex((alertRule) => alertRule.id === alertId);
    const deletedAlertRule = alerts[deletedAlertIndex];
    const nextAlerts = alerts.filter((alertRule) => alertRule.id !== alertId);
    setAlerts(nextAlerts);
    saveStoredValue(storageKeys.alerts, nextAlerts);
    showToast('Alerta excluído.', 'Desfazer', () => {
      const restoredAlerts = [...nextAlerts];
      restoredAlerts.splice(deletedAlertIndex, 0, deletedAlertRule);
      setAlerts(restoredAlerts);
      saveStoredValue(storageKeys.alerts, restoredAlerts);
    });
  }

  function handleCalculatorSubmit(submitEvent) {
    submitEvent.preventDefault();
    const cashPrice = Number(calculatorForm.cashPrice || 0);
    const milesNeeded = Number(calculatorForm.miles || 0);
    const emissionFees = Number(calculatorForm.fees || 0);
    const mileCost = Number(calculatorForm.mileCost || 0);

    if (cashPrice <= 0 || milesNeeded <= 0 || emissionFees < 0 || mileCost <= 0) {
      setCalculatorError('Informe preço em dinheiro, milhas e custo do milheiro com valores maiores que zero. As taxas podem ser zero.');
      return;
    }

    const equivalentCost = (milesNeeded / 1000) * mileCost + emissionFees;
    const difference = cashPrice - equivalentCost;
    const breakEvenMileCost = ((cashPrice - emissionFees) / milesNeeded) * 1000;
    setCalculatorError('');
    setCalculatorResult({
      equivalentCost,
      difference,
      breakEvenMileCost,
      recommendation: equivalentCost < cashPrice
        ? 'Usar milhas compensa neste cenário.'
        : 'Pagar em dinheiro compensa neste cenário.'
    });
  }

  function handleAdminSubmit(submitEvent) {
    submitEvent.preventDefault();
    const originCode = adminForm.originCode.trim().toUpperCase();
    const destinationCode = adminForm.destinationCode.trim().toUpperCase();
    const cashPrice = Number(adminForm.cashPrice || 0);

    if (!/^[A-Z]{3}$/.test(originCode) || !/^[A-Z]{3}$/.test(destinationCode)) {
      setAdminError('Use códigos de aeroporto com três letras, como FOR e LIS.');
      return;
    }
    if (cashPrice <= 0) {
      setAdminError('Informe um preço em dinheiro maior que zero antes de publicar.');
      return;
    }

    const newOffer = {
      id: `custom-${Date.now()}`,
      originCity: adminForm.originCity.trim(),
      originCode,
      destinationCity: adminForm.destinationCity.trim(),
      destinationCode,
      region: 'Curadoria manual',
      international: false,
      program: adminForm.program,
      airline: adminForm.airline.trim() || 'A confirmar',
      cashPrice,
      miles: Number(adminForm.miles || 0),
      fees: Number(adminForm.fees || 0),
      mileCost: 18,
      travelPeriod: adminForm.travelPeriod.trim() || 'Datas a confirmar',
      baggage: 'Conferir na fonte',
      stops: 'Conferir na fonte',
      verifiedAt: 'Agora',
      source: 'Cadastro manual da demonstração',
      score: 75,
      premiumOnly: false,
      note: adminForm.note.trim() || 'Oferta cadastrada manualmente para testar o fluxo de curadoria.'
    };

    const nextOffers = [newOffer, ...offers];
    setAdminError('');
    setOffers(nextOffers);
    saveStoredValue(storageKeys.offers, nextOffers);
    setActiveTab('offers');
    showToast('Oferta publicada no feed de demonstração.');
  }

  function resetDemo() {
    setOffers(seedOffers);
    setFavoriteOfferIds([]);
    setAlerts([]);
    saveStoredValue(storageKeys.offers, seedOffers);
    saveStoredValue(storageKeys.favorites, []);
    saveStoredValue(storageKeys.alerts, []);
    showToast('Demonstração restaurada.');
  }

  function openOfferDetails(offer) {
    setModalState({
      show: true,
      title: `${offer.originCity} para ${offer.destinationCity}`,
      offer,
      help: false
    });
  }

  function openHelp() {
    setModalState({
      show: true,
      title: 'Como avaliamos uma oferta',
      offer: null,
      help: true
    });
  }

  function renderOfferCard(offer) {
    const isFavorite = favoriteOfferIds.includes(offer.id);
    const isLocked = plan === 'free' && offer.premiumOnly;
    const equivalentCost = calculateEquivalentCost(offer);
    const verdict = createVerdict(offer);
    const milesText = offer.miles === 0 ? 'Sem milhas' : `${formatNumber(offer.miles)} milhas`;

    return (
      <Col lg={6} key={offer.id}>
        <Card className="h-100 shadow-sm position-relative overflow-hidden">
          <div className={isLocked ? 'opacity-50 pe-none user-select-none' : ''} style={isLocked ? { filter: 'blur(4px)' } : undefined}>
            <Card.Header className="bg-body d-flex align-items-center gap-2">
              <Badge bg={offer.score >= 90 ? 'warning' : 'success'} text={offer.score >= 90 ? 'dark' : undefined}>
                Pontuação {offer.score}/100
              </Badge>
              <Badge bg={offer.premiumOnly ? 'primary' : 'secondary'}>
                {offer.premiumOnly ? 'Premium' : 'Gratuito'}
              </Badge>
              <Button
                className="ms-auto"
                variant={isFavorite ? 'danger' : 'outline-danger'}
                size="sm"
                onClick={() => toggleFavorite(offer.id)}
                aria-pressed={isFavorite}
                aria-label={isFavorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
              >
                <i className={isFavorite ? 'bi bi-heart-fill' : 'bi bi-heart'} aria-hidden="true" />
              </Button>
            </Card.Header>
            <Card.Body>
              <ProgressBar
                className="mb-3"
                now={offer.score}
                variant={offer.score >= 90 ? 'success' : 'primary'}
                aria-label={`Pontuação da oferta: ${offer.score} de 100`}
              />
              <Card.Title as="h3" className="h5">
                {offer.originCity} <i className="bi bi-arrow-right text-primary" aria-hidden="true" /> {offer.destinationCity}
              </Card.Title>
              <Card.Subtitle className="mb-3 text-body-secondary">
                {offer.originCode} para {offer.destinationCode} · {offer.region}
              </Card.Subtitle>

              <Row className="g-2 small mb-3">
                <Col xs={6}><span className="text-body-secondary d-block">Programa</span><strong>{offer.program}</strong></Col>
                <Col xs={6}><span className="text-body-secondary d-block">Companhia</span><strong>{offer.airline || 'A confirmar'}</strong></Col>
                <Col xs={6}><span className="text-body-secondary d-block">Período</span><strong>{offer.travelPeriod}</strong></Col>
                <Col xs={6}><span className="text-body-secondary d-block">Trajeto</span><strong>{offer.stops}</strong></Col>
                <Col xs={6}><span className="text-body-secondary d-block">Bagagem</span><strong>{offer.baggage}</strong></Col>
                <Col xs={6}><span className="text-body-secondary d-block">Verificação</span><strong>{offer.verifiedAt}</strong></Col>
              </Row>

              <ListGroup variant="flush" className="border rounded mb-3">
                <ListGroup.Item className="d-flex justify-content-between gap-3">
                  <span>Em dinheiro</span>
                  <strong className="fs-5">{formatCurrency(offer.cashPrice)}</strong>
                </ListGroup.Item>
                <ListGroup.Item className="d-flex justify-content-between gap-3">
                  <span>Com milhas</span>
                  <strong>{milesText}</strong>
                </ListGroup.Item>
                <ListGroup.Item className="d-flex justify-content-between gap-3">
                  <span>Taxas da emissão</span>
                  <strong>{formatCurrency(offer.fees)}</strong>
                </ListGroup.Item>
                <ListGroup.Item className="d-flex justify-content-between gap-3">
                  <span>Custo equivalente das milhas</span>
                  <strong>{formatCurrency(equivalentCost)}</strong>
                </ListGroup.Item>
              </ListGroup>

              <Alert variant={verdict.variant} className="py-2">
                {verdict.text}
              </Alert>
              <Card.Text className="text-body-secondary">{offer.note}</Card.Text>
            </Card.Body>
            <Card.Footer className="bg-body d-flex flex-column flex-sm-row gap-2">
              <Button variant="primary" className="flex-fill" onClick={() => openOfferDetails(offer)}>
                Ver detalhes
              </Button>
              <Button variant="outline-primary" className="flex-fill" onClick={() => prepareAlertFromOffer(offer)}>
                <i className="bi bi-bell me-2" aria-hidden="true" />
                Criar alerta parecido
              </Button>
            </Card.Footer>
          </div>

          {isLocked && (
            <div className="position-absolute bottom-0 start-0 end-0 p-3">
              <Alert variant="warning" className="shadow mb-0 text-center">
                <Alert.Heading as="h3" className="h5">Oferta Premium</Alert.Heading>
                <p>No plano gratuito, as melhores ofertas aparecem depois. Ative o Premium da demonstração para ver agora.</p>
                <Button variant="warning" onClick={() => { setPlan('premium'); showToast('Plano Premium da demonstração ativado.'); }}>
                  Ver como Premium
                </Button>
              </Alert>
            </div>
          )}
        </Card>
      </Col>
    );
  }

  function renderOffers() {
    return (
      <>
        <Row className="align-items-start g-3 mb-3">
          <Col>
            <p className="text-primary fw-bold text-uppercase small mb-1">Fortaleza e Nordeste primeiro</p>
            <h1 className="h2 mb-2">Ofertas para você</h1>
            <p className="text-body-secondary mb-0">
              Compare o custo em dinheiro e em milhas, com taxas, bagagem e horário da verificação em cada cartão.
            </p>
          </Col>
          <Col xs="auto">
            <Button variant="outline-primary" onClick={openHelp}>
              <i className="bi bi-info-circle me-2" aria-hidden="true" />
              Como avaliamos
            </Button>
          </Col>
        </Row>

        <Alert variant="info" className="d-flex flex-wrap align-items-center gap-2">
          <span className="fw-semibold">Demonstração com ofertas fictícias</span>
          <Badge bg="primary">{offers.length} ofertas</Badge>
          <Badge bg="secondary">{alerts.length} alertas</Badge>
          <Badge bg="danger">{favoriteOfferIds.length} favoritas</Badge>
        </Alert>

        <InputGroup size="lg" className="mb-3">
          <InputGroup.Text aria-hidden="true"><i className="bi bi-search" /></InputGroup.Text>
          <Form.Control
            id="destination-search"
            type="search"
            placeholder="Buscar destino ou região"
            aria-label="Buscar destino ou região"
            value={filters.destination}
            onChange={(changeEvent) => updateFilter('destination', changeEvent.target.value)}
          />
          {filters.destination !== '' && (
            <Button variant="outline-secondary" onClick={() => updateFilter('destination', '')} aria-label="Limpar busca">
              <i className="bi bi-x-lg" aria-hidden="true" />
            </Button>
          )}
        </InputGroup>

        <Accordion defaultActiveKey="filters" className="mb-3">
          <Accordion.Item eventKey="filters">
            <Accordion.Header>Filtros e ordenação</Accordion.Header>
            <Accordion.Body>
              <Form>
                <Row className="g-3">
                  <Col md={6} lg={3}>
                    <Form.Group controlId="origin-filter">
                      <Form.Label>Origem</Form.Label>
                      <Form.Select value={filters.origin} onChange={(changeEvent) => updateFilter('origin', changeEvent.target.value)}>
                        <option value="">Todas as origens</option>
                        <option value="FOR">Fortaleza (FOR)</option>
                        <option value="REC">Recife (REC)</option>
                        <option value="SSA">Salvador (SSA)</option>
                        <option value="NAT">Natal (NAT)</option>
                        <option value="JPA">João Pessoa (JPA)</option>
                      </Form.Select>
                    </Form.Group>
                  </Col>
                  <Col md={6} lg={3}>
                    <Form.Group controlId="program-filter">
                      <Form.Label>Programa</Form.Label>
                      <Form.Select value={filters.program} onChange={(changeEvent) => updateFilter('program', changeEvent.target.value)}>
                        <option value="">Todos</option>
                        <option>Smiles</option>
                        <option>LATAM Pass</option>
                        <option>Azul Fidelidade</option>
                        <option>Dinheiro</option>
                      </Form.Select>
                    </Form.Group>
                  </Col>
                  <Col md={6} lg={3}>
                    <Form.Group controlId="maximum-price-filter">
                      <Form.Label>Preço máximo em dinheiro</Form.Label>
                      <Form.Control
                        type="number"
                        min="0"
                        step="50"
                        placeholder="Ex.: 1500"
                        value={filters.maximumPrice}
                        onChange={(changeEvent) => updateFilter('maximumPrice', changeEvent.target.value)}
                      />
                    </Form.Group>
                  </Col>
                  <Col md={6} lg={3}>
                    <Form.Group controlId="sort-filter">
                      <Form.Label>Ordenar por</Form.Label>
                      <Form.Select value={filters.sort} onChange={(changeEvent) => updateFilter('sort', changeEvent.target.value)}>
                        <option value="score">Melhor oportunidade</option>
                        <option value="cash">Menor preço em dinheiro</option>
                        <option value="miles">Menor quantidade de milhas</option>
                        <option value="recent">Verificação mais recente</option>
                      </Form.Select>
                    </Form.Group>
                  </Col>
                </Row>
              </Form>
            </Accordion.Body>
          </Accordion.Item>
        </Accordion>

        <div className="d-flex flex-wrap gap-2 mb-3" aria-label="Filtros rápidos">
          {quickFilters.map((quickFilter) => (
            <Button
              key={quickFilter.key}
              variant={filters.quick === quickFilter.key ? 'primary' : 'outline-primary'}
              aria-pressed={filters.quick === quickFilter.key}
              onClick={() => updateFilter('quick', quickFilter.key)}
            >
              {filters.quick === quickFilter.key && <i className="bi bi-check-lg me-1" aria-hidden="true" />}
              {quickFilter.label}
            </Button>
          ))}
          <Button variant="outline-secondary" onClick={() => { updateFilter('origin', 'FOR'); showToast('Mostrando ofertas saindo de Fortaleza.'); }}>
            Saindo de Fortaleza
          </Button>
          <Button variant="outline-secondary" onClick={() => { updateFilter('maximumPrice', '1500'); showToast('Mostrando ofertas até R$ 1.500 em dinheiro.'); }}>
            Até R$ 1.500
          </Button>
        </div>

        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
          <p className="text-body-secondary mb-0" aria-live="polite">
            {filteredOffers.length} oferta(s) encontrada(s).{' '}
            {activeFilterDescriptions.length === 0 ? 'Sem filtros ativos.' : `Filtros: ${activeFilterDescriptions.join(', ')}.`}{' '}
            Plano: {plan === 'premium' ? 'Premium' : 'Gratuito'}.
          </p>
          <Button variant="link" className="p-0" onClick={clearFilters}>Limpar filtros</Button>
        </div>

        {filteredOffers.length === 0 ? (
          <Alert variant="secondary" className="text-center py-5">
            <Alert.Heading as="h2" className="h4">Nenhuma oferta combina com os filtros.</Alert.Heading>
            <p>Limpe os filtros para ver todo o feed ou crie um alerta para esta busca.</p>
            <Button variant="primary" onClick={clearFilters}>Limpar filtros</Button>
          </Alert>
        ) : (
          <Row className="g-3">{filteredOffers.map(renderOfferCard)}</Row>
        )}
      </>
    );
  }

  function renderMiles() {
    return (
      <>
        <h1 className="h2 mb-2">Fábrica de milhas</h1>
        <p className="text-body-secondary">
          Promoções de transferência e acúmulo entram aqui depois da conferência das regras, prazos, limites e elegibilidade.
        </p>
        <Row className="g-3 mb-4">
          {transferOffers.map((transferOffer) => (
            <Col md={6} lg={4} key={`${transferOffer.originProgram}-${transferOffer.destinationProgram}`}>
              <Card className="h-100 shadow-sm">
                <Card.Body>
                  <Badge bg="warning" text="dark" className="mb-3">{transferOffer.deadline}</Badge>
                  <div className="display-5 fw-semibold text-primary">{transferOffer.bonusPercent}%</div>
                  <Card.Title as="h2" className="h5">
                    {transferOffer.originProgram} para {transferOffer.destinationProgram}
                  </Card.Title>
                  <ListGroup variant="flush" className="mb-3">
                    <ListGroup.Item><strong>Paridade:</strong> {transferOffer.parity}</ListGroup.Item>
                    <ListGroup.Item><strong>Mínimo:</strong> {transferOffer.minimum}</ListGroup.Item>
                  </ListGroup>
                  <Card.Text className="text-body-secondary">{transferOffer.condition}</Card.Text>
                </Card.Body>
                <Card.Footer className="bg-body">
                  <Button
                    variant="outline-primary"
                    className="w-100"
                    onClick={() => {
                      setAlertForm((currentAlertForm) => ({
                        ...currentAlertForm,
                        destination: 'qualquer destino',
                        program: transferOffer.destinationProgram
                      }));
                      setActiveTab('alerts');
                      showToast('Alerta de transferência preparado.');
                    }}
                  >
                    Alertar transferências parecidas
                  </Button>
                </Card.Footer>
              </Card>
            </Col>
          ))}
        </Row>
        <Alert variant="secondary">
          <Alert.Heading as="h2" className="h5">Regra de publicação</Alert.Heading>
          <p className="mb-0">
            Bônus alto sozinho não basta. O cartão precisa mostrar paridade, lote mínimo, prazo de crédito, validade das milhas bônus, necessidade de clube ou cartão e custo estimado do milheiro.
          </p>
        </Alert>
      </>
    );
  }

  function renderAlerts() {
    return (
      <Row className="g-4">
        <Col lg={6}>
          <Card className="shadow-sm">
            <Card.Body>
              <h1 className="h2 mb-2">Criar alerta</h1>
              <p className="text-body-secondary">
                Nesta demonstração, o alerta fica salvo no navegador e mostra quantas ofertas atuais combinam com a regra.
              </p>
              <Form onSubmit={handleAlertSubmit}>
                <Row className="g-3">
                  <Col md={6}>
                    <Form.Group controlId="alert-origin">
                      <Form.Label>Origem</Form.Label>
                      <Form.Select value={alertForm.origin} onChange={(changeEvent) => setAlertForm({ ...alertForm, origin: changeEvent.target.value })}>
                        <option value="FOR">Fortaleza (FOR)</option>
                        <option value="REC">Recife (REC)</option>
                        <option value="SSA">Salvador (SSA)</option>
                        <option value="NAT">Natal (NAT)</option>
                        <option value="JPA">João Pessoa (JPA)</option>
                        <option value="">Qualquer origem</option>
                      </Form.Select>
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="alert-destination">
                      <Form.Label>Destino ou região</Form.Label>
                      <Form.Control
                        placeholder="Ex.: Europa, Lisboa, qualquer destino"
                        value={alertForm.destination}
                        onChange={(changeEvent) => setAlertForm({ ...alertForm, destination: changeEvent.target.value })}
                      />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="alert-program">
                      <Form.Label>Programa preferido</Form.Label>
                      <Form.Select value={alertForm.program} onChange={(changeEvent) => setAlertForm({ ...alertForm, program: changeEvent.target.value })}>
                        <option value="">Qualquer programa</option>
                        <option>Smiles</option>
                        <option>LATAM Pass</option>
                        <option>Azul Fidelidade</option>
                        <option>Dinheiro</option>
                      </Form.Select>
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="alert-channel">
                      <Form.Label>Canal</Form.Label>
                      <Form.Select value={alertForm.channel} onChange={(changeEvent) => setAlertForm({ ...alertForm, channel: changeEvent.target.value })}>
                        <option>Telegram</option>
                        <option>E-mail</option>
                        <option>Notificação no aplicativo</option>
                      </Form.Select>
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="alert-maximum-price">
                      <Form.Label>Teto em dinheiro</Form.Label>
                      <Form.Control
                        type="number"
                        min="0"
                        step="50"
                        placeholder="Ex.: 1800"
                        value={alertForm.maximumPrice}
                        onChange={(changeEvent) => setAlertForm({ ...alertForm, maximumPrice: changeEvent.target.value })}
                      />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="alert-maximum-miles">
                      <Form.Label>Teto em milhas</Form.Label>
                      <Form.Control
                        type="number"
                        min="0"
                        step="1000"
                        placeholder="Ex.: 60000"
                        value={alertForm.maximumMiles}
                        onChange={(changeEvent) => setAlertForm({ ...alertForm, maximumMiles: changeEvent.target.value })}
                      />
                    </Form.Group>
                  </Col>
                </Row>
                {alertError !== '' && <Alert variant="danger" className="mt-3 mb-0">{alertError}</Alert>}
                <Button type="submit" variant="primary" className="mt-4">
                  <i className="bi bi-bell me-2" aria-hidden="true" />
                  Salvar alerta
                </Button>
              </Form>
            </Card.Body>
          </Card>
        </Col>
        <Col lg={6}>
          <Card className="shadow-sm">
            <Card.Body>
              <h2 className="h4 mb-3">Meus alertas</h2>
              {alerts.length === 0 ? (
                <Alert variant="secondary" className="text-center mb-0">
                  <Alert.Heading as="h3" className="h5">Nenhum alerta criado.</Alert.Heading>
                  <p className="mb-0">Crie o primeiro alerta ao lado.</p>
                </Alert>
              ) : (
                <ListGroup>
                  {alerts.map((alertRule) => {
                    const matchingOffersCount = countMatchingOffers(alertRule, offers);
                    return (
                      <ListGroup.Item key={alertRule.id} className="d-flex justify-content-between align-items-start gap-3">
                        <div>
                          <h3 className="h6 mb-1">
                            {alertRule.origin || 'Qualquer origem'} para {alertRule.destination || 'qualquer destino'}
                          </h3>
                          <p className="text-body-secondary mb-2">
                            {alertRule.program || 'qualquer programa'} · {alertRule.channel}
                          </p>
                          <Badge bg="success">{matchingOffersCount} oferta(s) atual(is) combinam</Badge>
                        </div>
                        <Button variant="outline-danger" size="sm" onClick={() => deleteAlert(alertRule.id)}>
                          Excluir
                        </Button>
                      </ListGroup.Item>
                    );
                  })}
                </ListGroup>
              )}
            </Card.Body>
          </Card>
        </Col>
      </Row>
    );
  }

  function renderCalculator() {
    return (
      <Row className="g-4">
        <Col lg={6}>
          <Card className="shadow-sm">
            <Card.Body>
              <h1 className="h2 mb-2">Dinheiro ou milhas?</h1>
              <p className="text-body-secondary">
                Informe o preço total em dinheiro, a quantidade de milhas, as taxas e quanto custa gerar ou comprar cada milheiro.
              </p>
              <Form onSubmit={handleCalculatorSubmit}>
                <Row className="g-3">
                  <Col md={6}>
                    <Form.Group controlId="calculator-cash">
                      <Form.Label>Preço em dinheiro</Form.Label>
                      <Form.Control type="number" min="0" step="0.01" value={calculatorForm.cashPrice} onChange={(changeEvent) => setCalculatorForm({ ...calculatorForm, cashPrice: changeEvent.target.value })} />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="calculator-miles">
                      <Form.Label>Milhas necessárias</Form.Label>
                      <Form.Control type="number" min="0" step="500" value={calculatorForm.miles} onChange={(changeEvent) => setCalculatorForm({ ...calculatorForm, miles: changeEvent.target.value })} />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="calculator-fees">
                      <Form.Label>Taxas da emissão com milhas</Form.Label>
                      <Form.Control type="number" min="0" step="0.01" value={calculatorForm.fees} onChange={(changeEvent) => setCalculatorForm({ ...calculatorForm, fees: changeEvent.target.value })} />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="calculator-mile-cost">
                      <Form.Label>Custo do milheiro</Form.Label>
                      <Form.Control type="number" min="0" step="0.50" value={calculatorForm.mileCost} onChange={(changeEvent) => setCalculatorForm({ ...calculatorForm, mileCost: changeEvent.target.value })} />
                    </Form.Group>
                  </Col>
                </Row>
                {calculatorError !== '' && <Alert variant="danger" className="mt-3 mb-0">{calculatorError}</Alert>}
                <Button type="submit" variant="primary" className="mt-4">Calcular</Button>
              </Form>
            </Card.Body>
          </Card>
        </Col>
        <Col lg={6}>
          <Card bg="primary" text="white" className="shadow-sm h-100">
            <Card.Body>
              <p className="text-uppercase fw-bold small mb-2">Resultado</p>
              {calculatorResult === null ? (
                <>
                  <h2 className="h4">Pronto para calcular</h2>
                  <p className="mb-0">Preencha os valores e toque em Calcular para comparar os dois caminhos.</p>
                </>
              ) : (
                <>
                  <div className="display-5 fw-semibold">{formatCurrency(calculatorResult.equivalentCost)}</div>
                  <p className="fs-5">{calculatorResult.recommendation}</p>
                  <p>Diferença para o preço em dinheiro: {formatCurrency(Math.abs(calculatorResult.difference))}.</p>
                  <p className="mb-0">
                    Ponto de equilíbrio: até {formatCurrency(calculatorResult.breakEvenMileCost)} por milheiro, antes de considerar validade, flexibilidade e custo de oportunidade dos pontos.
                  </p>
                </>
              )}
            </Card.Body>
          </Card>
        </Col>
      </Row>
    );
  }

  function renderAdmin() {
    const adminFields = [
      ['originCity', 'Cidade de origem', 'text', 'Fortaleza'],
      ['originCode', 'Código de origem', 'text', 'FOR'],
      ['destinationCity', 'Cidade de destino', 'text', 'Ex.: Lisboa'],
      ['destinationCode', 'Código de destino', 'text', 'LIS'],
      ['airline', 'Companhia', 'text', 'Ex.: TAP'],
      ['cashPrice', 'Preço em dinheiro', 'number', 'Ex.: 1899'],
      ['miles', 'Milhas', 'number', 'Ex.: 62000'],
      ['fees', 'Taxas', 'number', 'Ex.: 214'],
      ['travelPeriod', 'Período da viagem', 'text', 'Ex.: maio a junho de 2027']
    ];

    return (
      <Row className="g-4">
        <Col lg={7}>
          <Card className="shadow-sm">
            <Card.Body>
              <h1 className="h2 mb-2">Adicionar oferta à curadoria</h1>
              <p className="text-body-secondary">Este formulário simula o painel interno. A oferta entra no feed deste navegador.</p>
              <Form onSubmit={handleAdminSubmit}>
                <Row className="g-3">
                  {adminFields.map(([fieldName, fieldLabel, fieldType, fieldPlaceholder]) => (
                    <Col md={6} key={fieldName}>
                      <Form.Group controlId={`admin-${fieldName}`}>
                        <Form.Label>{fieldLabel}</Form.Label>
                        <Form.Control
                          type={fieldType}
                          placeholder={fieldPlaceholder}
                          maxLength={fieldName.endsWith('Code') ? 3 : undefined}
                          required={['originCity', 'originCode', 'destinationCity', 'destinationCode', 'cashPrice'].includes(fieldName)}
                          value={adminForm[fieldName]}
                          onChange={(changeEvent) => setAdminForm({ ...adminForm, [fieldName]: changeEvent.target.value })}
                        />
                      </Form.Group>
                    </Col>
                  ))}
                  <Col md={6}>
                    <Form.Group controlId="admin-program">
                      <Form.Label>Programa</Form.Label>
                      <Form.Select value={adminForm.program} onChange={(changeEvent) => setAdminForm({ ...adminForm, program: changeEvent.target.value })}>
                        <option>Smiles</option>
                        <option>LATAM Pass</option>
                        <option>Azul Fidelidade</option>
                        <option>Dinheiro</option>
                      </Form.Select>
                    </Form.Group>
                  </Col>
                  <Col xs={12}>
                    <Form.Group controlId="admin-note">
                      <Form.Label>Observação da curadoria</Form.Label>
                      <Form.Control
                        as="textarea"
                        rows={3}
                        placeholder="Ex.: tarifa com bagagem de mão, datas flexíveis e boa disponibilidade nos dias de semana."
                        value={adminForm.note}
                        onChange={(changeEvent) => setAdminForm({ ...adminForm, note: changeEvent.target.value })}
                      />
                    </Form.Group>
                  </Col>
                </Row>
                {adminError !== '' && <Alert variant="danger" className="mt-3 mb-0">{adminError}</Alert>}
                <div className="d-flex flex-wrap gap-2 mt-4">
                  <Button type="submit" variant="primary">Publicar no feed de demonstração</Button>
                  <Button type="button" variant="outline-secondary" onClick={resetDemo}>Restaurar demonstração</Button>
                </div>
              </Form>
            </Card.Body>
          </Card>
        </Col>
        <Col lg={5}>
          <Card className="shadow-sm">
            <Card.Body>
              <h2 className="h4 mb-3">Fluxo de qualidade</h2>
              <ListGroup as="ol" numbered>
                <ListGroup.Item as="li">Receber candidato de API, RSS, canal público ou cadastro manual.</ListGroup.Item>
                <ListGroup.Item as="li">Normalizar rota, datas, programa, taxas e bagagem.</ListGroup.Item>
                <ListGroup.Item as="li">Conferir a oferta na fonte oficial.</ListGroup.Item>
                <ListGroup.Item as="li">Calcular custo equivalente e pontuação.</ListGroup.Item>
                <ListGroup.Item as="li">Publicar, disparar alertas e registrar validade.</ListGroup.Item>
                <ListGroup.Item as="li">Expirar automaticamente quando a fonte mudar ou o prazo terminar.</ListGroup.Item>
              </ListGroup>
              <p className="text-body-secondary mt-3 mb-0">
                A automação encontra candidatos. A curadoria protege a confiança do produto.
              </p>
            </Card.Body>
          </Card>
        </Col>
      </Row>
    );
  }

  return (
    <div className={largeText ? 'fs-5' : undefined}>
      <Navbar expand="lg" sticky="top" className="bg-body-tertiary border-bottom">
        <Container>
          <Navbar.Brand href="#" onClick={(clickEvent) => { clickEvent.preventDefault(); setActiveTab('offers'); }} className="fw-bold">
            <span className="badge text-bg-primary me-2">R</span>
            RotaCerta
            <span className="d-none d-md-inline text-body-secondary fw-normal small ms-2">Passagens e milhas</span>
          </Navbar.Brand>
          <Navbar.Toggle aria-controls="main-navigation" />
          <Navbar.Collapse id="main-navigation">
            <Nav className="me-auto" activeKey={activeTab} onSelect={(selectedKey) => setActiveTab(selectedKey)}>
              {navigationItems.map((navigationItem) => (
                <Nav.Link key={navigationItem.key} eventKey={navigationItem.key}>
                  <i className={`bi ${navigationItem.icon} me-1`} aria-hidden="true" />
                  {navigationItem.label}
                </Nav.Link>
              ))}
            </Nav>
            <div className="d-flex flex-wrap align-items-center gap-2 py-2 py-lg-0">
              <ButtonGroup aria-label="Simular plano">
                <Button variant={plan === 'free' ? 'primary' : 'outline-primary'} aria-pressed={plan === 'free'} onClick={() => setPlan('free')}>
                  Gratuito
                </Button>
                <Button variant={plan === 'premium' ? 'primary' : 'outline-primary'} aria-pressed={plan === 'premium'} onClick={() => setPlan('premium')}>
                  Premium
                </Button>
              </ButtonGroup>
              <Button variant="outline-secondary" aria-pressed={theme === 'dark'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
                <i className={theme === 'dark' ? 'bi bi-sun' : 'bi bi-moon-stars'} aria-hidden="true" />
                <span className="d-none d-xl-inline ms-2">{theme === 'dark' ? 'Tema claro' : 'Tema escuro'}</span>
              </Button>
              <Button variant="outline-secondary" aria-pressed={largeText} onClick={() => setLargeText(!largeText)}>
                <i className="bi bi-type" aria-hidden="true" />
                <span className="d-none d-xl-inline ms-2">Texto maior</span>
              </Button>
            </div>
          </Navbar.Collapse>
        </Container>
      </Navbar>

      <Container as="main" className="py-4 pb-5 mb-5">
        {activeTab === 'offers' && renderOffers()}
        {activeTab === 'miles' && renderMiles()}
        {activeTab === 'alerts' && renderAlerts()}
        {activeTab === 'calculator' && renderCalculator()}
        {activeTab === 'admin' && renderAdmin()}
      </Container>

      <Container as="footer" className="pb-5 mb-5 text-body-secondary small">
        RotaCerta é um nome provisório. As ofertas exibidas são fictícias e servem para testar fluxo, interface e regras do MVP.
      </Container>

      <Button
        variant="primary"
        className="position-fixed bottom-0 end-0 m-3 mb-5 mb-lg-3 rounded-pill shadow"
        style={{ zIndex: 1030 }}
        onClick={() => {
          setActiveTab('alerts');
          window.setTimeout(() => document.querySelector('#alert-origin')?.focus(), 0);
        }}
      >
        <i className="bi bi-bell me-2" aria-hidden="true" />
        Criar alerta
      </Button>

      <Nav
        className="fixed-bottom bg-body border-top d-lg-none justify-content-around py-1"
        activeKey={activeTab}
        onSelect={(selectedKey) => setActiveTab(selectedKey)}
        aria-label="Navegação principal"
      >
        {navigationItems.map((navigationItem) => (
          <Nav.Link key={navigationItem.key} eventKey={navigationItem.key} className="text-center small px-2">
            <i className={`bi ${navigationItem.icon} d-block fs-5`} aria-hidden="true" />
            {navigationItem.label}
          </Nav.Link>
        ))}
      </Nav>

      <Modal show={modalState.show} onHide={() => setModalState({ ...modalState, show: false })} centered>
        <Modal.Header closeButton>
          <Modal.Title>{modalState.title}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {modalState.help && (
            <>
              <p><strong>Pontuação:</strong> resume preço, disponibilidade, período, bagagem e qualidade da rota.</p>
              <p><strong>Custo equivalente:</strong> milhas multiplicadas pelo custo estimado do milheiro, mais as taxas da emissão.</p>
              <p><strong>Verificação:</strong> cada oferta real precisa mostrar fonte, horário da última conferência e validade estimada.</p>
              <p className="mb-0"><strong>Decisão:</strong> compare o custo equivalente com o preço em dinheiro e considere validade dos pontos, flexibilidade e bagagem.</p>
            </>
          )}
          {modalState.offer !== null && (
            <ListGroup variant="flush">
              <ListGroup.Item><strong>Rota:</strong> {modalState.offer.originCity} ({modalState.offer.originCode}) para {modalState.offer.destinationCity} ({modalState.offer.destinationCode})</ListGroup.Item>
              <ListGroup.Item><strong>Programa:</strong> {modalState.offer.program}</ListGroup.Item>
              <ListGroup.Item><strong>Companhia:</strong> {modalState.offer.airline || 'A confirmar'}</ListGroup.Item>
              <ListGroup.Item><strong>Período:</strong> {modalState.offer.travelPeriod}</ListGroup.Item>
              <ListGroup.Item><strong>Bagagem:</strong> {modalState.offer.baggage}</ListGroup.Item>
              <ListGroup.Item><strong>Preço em dinheiro:</strong> {formatCurrency(modalState.offer.cashPrice)}</ListGroup.Item>
              <ListGroup.Item><strong>Milhas:</strong> {modalState.offer.miles === 0 ? 'Sem milhas' : formatNumber(modalState.offer.miles)}</ListGroup.Item>
              <ListGroup.Item><strong>Taxas:</strong> {formatCurrency(modalState.offer.fees)}</ListGroup.Item>
              <ListGroup.Item><strong>Fonte:</strong> {modalState.offer.source}</ListGroup.Item>
              <ListGroup.Item><strong>Verificação:</strong> {modalState.offer.verifiedAt}</ListGroup.Item>
              <ListGroup.Item>{modalState.offer.note}</ListGroup.Item>
            </ListGroup>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setModalState({ ...modalState, show: false })}>Fechar</Button>
        </Modal.Footer>
      </Modal>

      <ToastContainer position="bottom-end" className="p-3" style={{ zIndex: 1080 }}>
        <Toast
          show={toastState.show}
          onClose={() => setToastState({ ...toastState, show: false, action: null })}
          delay={toastState.actionLabel ? 6000 : 3200}
          autohide
        >
          <Toast.Header>
            <strong className="me-auto">RotaCerta</strong>
          </Toast.Header>
          <Toast.Body className="d-flex align-items-center justify-content-between gap-3">
            <span>{toastState.message}</span>
            {toastState.actionLabel !== '' && (
              <Button
                variant="link"
                className="p-0 text-nowrap"
                onClick={() => {
                  if (toastState.action !== null) toastState.action();
                  setToastState({ ...toastState, show: false, action: null });
                }}
              >
                {toastState.actionLabel}
              </Button>
            )}
          </Toast.Body>
        </Toast>
      </ToastContainer>
    </div>
  );
}
