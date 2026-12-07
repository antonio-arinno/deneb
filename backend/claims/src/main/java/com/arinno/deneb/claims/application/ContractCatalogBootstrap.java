package com.arinno.deneb.claims.application;

import com.arinno.deneb.claims.domain.ContractStatus;
import com.arinno.deneb.claims.domain.ClaimStatusOption;
import com.arinno.deneb.claims.domain.InsuranceContract;
import com.arinno.deneb.claims.persistence.ContractStatusRepository;
import com.arinno.deneb.claims.persistence.ClaimStatusOptionRepository;
import com.arinno.deneb.claims.persistence.InsuranceContractRepository;
import com.arinno.deneb.organization.application.CompanyRegisteredEvent;
import com.arinno.deneb.organization.persistence.CompanyRepository;
import java.util.List;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

@Component
public class ContractCatalogBootstrap implements ApplicationRunner {
    private final CompanyRepository companies;
    private final InsuranceContractRepository contracts;
    private final ContractStatusRepository statuses;
    private final ClaimStatusOptionRepository statusOptions;

    public ContractCatalogBootstrap(CompanyRepository companies, InsuranceContractRepository contracts,
                                   ContractStatusRepository statuses, ClaimStatusOptionRepository statusOptions) {
        this.companies = companies;
        this.contracts = contracts;
        this.statuses = statuses;
        this.statusOptions = statusOptions;
    }

    @Override
    public void run(ApplicationArguments args) {
        companies.findAll().forEach(company -> provision(company.getId()));
    }

    @EventListener
    public void companyRegistered(CompanyRegisteredEvent event) {
        provision(event.companyId());
    }

    private void provision(Long companyId) {
        provisionContract(companyId, "HELVETIA", "Helvetia", helvetiaStatuses());
        provisionContract(companyId, "MURIMAR", "Murimar", murimarStatuses());
        provisionContract(companyId, "OCCIDENT", "Occident", occidentStatuses());
    }

    private void provisionContract(Long companyId, String code, String name, List<StatusDefinition> definitions) {
        InsuranceContract contract = contracts.findByCompanyIdAndCode(companyId, code)
                .orElseGet(() -> contracts.save(new InsuranceContract(companyId, code, name)));
        for (StatusDefinition definition : definitions) {
            ClaimStatusOption option = statusOptions
                    .findFirstByCompanyIdAndLabelIgnoreCaseAndCommonCategoryOrderByIdAsc(
                            companyId, definition.label(), definition.category())
                    .orElseGet(() -> statusOptions.save(new ClaimStatusOption(companyId,
                            definition.label(), definition.category())));
            if (!statuses.existsByContractIdAndOption_Id(contract.getId(), option.getId())) {
                statuses.save(new ContractStatus(companyId, contract.getId(), option,
                        definition.order(), definition.order() == 1));
            }
        }
    }

    private List<StatusDefinition> helvetiaStatuses() {
        return List.of(
                status("Iniciadas gestiones", "GESTION", 1),
                status("Acepta culpa", "RESPONSABILIDAD", 2),
                status("Pendiente respuesta causante", "PENDIENTE", 3),
                status("Pendiente documentación / información", "PENDIENTE", 4),
                status("Pendiente recibos de recobro", "PENDIENTE", 5),
                status("Pendiente cierre", "PENDIENTE", 6),
                status("Pendiente pase judicial", "JUDICIAL", 7),
                status("Pendiente recepción de pago", "COBRO", 8),
                status("Terminado - cobrado 100%", "CERRADO", 9),
                status("Terminado - cobrado menos", "CERRADO", 10),
                status("Terminado - fallido", "CERRADO", 11),
                status("Terminado - acción judicial", "JUDICIAL", 12),
                status("Improcedente", "CERRADO", 13));
    }

    private List<StatusDefinition> murimarStatuses() {
        return List.of(
                status("Localizando referencias", "GESTION", 1),
                status("Pendiente respuesta causante", "PENDIENTE", 2),
                status("Pendiente documentación / información Murimar", "PENDIENTE", 3),
                status("Pendiente Murimar acepte oferta", "PENDIENTE", 4),
                status("Pendiente respuesta compañía contraria", "PENDIENTE", 5),
                status("Aceptan responsabilidad", "RESPONSABILIDAD", 6),
                status("Pendiente pago", "COBRO", 7),
                status("Terminado", "CERRADO", 8),
                status("Pasa a acción judicial", "JUDICIAL", 9),
                status("Caso improcedente", "CERRADO", 10));
    }

    private List<StatusDefinition> occidentStatuses() {
        return List.of(
                status("Iniciadas gestiones", "GESTION", 1),
                status("Pendiente respuesta eléctrica", "PENDIENTE", 2),
                status("Pendiente respuesta causante", "PENDIENTE", 3),
                status("Pendiente documentación / información cliente", "PENDIENTE", 4),
                status("Pendiente estudio compañía", "PENDIENTE", 5),
                status("Acepta culpa - pendiente oferta", "RESPONSABILIDAD", 6),
                status("Pendiente respuesta SGR", "PENDIENTE", 7),
                status("Pendiente recepción de pago", "COBRO", 8),
                status("Pago causante", "COBRO", 9),
                status("Pago a plazos", "COBRO", 10),
                status("Terminado - cobrado", "CERRADO", 11),
                status("Terminado - acción judicial", "JUDICIAL", 12),
                status("Terminado - fallido", "CERRADO", 13),
                status("Terminado - improcedente", "CERRADO", 14));
    }

    private StatusDefinition status(String label, String category, int order) {
        return new StatusDefinition(label, category, order);
    }

    private record StatusDefinition(String label, String category, int order) {
    }
}
