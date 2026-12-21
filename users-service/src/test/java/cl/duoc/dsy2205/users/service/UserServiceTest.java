package cl.duoc.dsy2205.users.service;

import cl.duoc.dsy2205.users.dto.UserDtos.*;
import cl.duoc.dsy2205.users.model.UserAccount;
import cl.duoc.dsy2205.users.repository.UserRepository;
import cl.duoc.dsy2205.users.security.TokenService;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {
    @Mock UserRepository repository;
    @Mock PasswordEncoder passwords;
    @Mock TokenService tokens;
    UserService service;
    UserAccount account;

    @BeforeEach
    void setUp() {
        service = new UserService(repository, passwords, tokens);
        account = new UserAccount("ana", "ana@example.test", "hash", "Ana");
        ReflectionTestUtils.setField(account, "id", 7L);
    }

    @Test
    void registerNormalizesIdentifiersAndHashesPassword() {
        when(passwords.encode("Password!123")).thenReturn("encoded");
        when(repository.save(any(UserAccount.class))).thenAnswer(invocation -> {
            UserAccount saved = invocation.getArgument(0);
            assertThat(saved.getPasswordHash()).isEqualTo("encoded");
            return saved;
        });
        var result = service.register(new RegisterRequest(" ANA ", " ANA@EXAMPLE.TEST ", "Password!123", "Ana"));
        assertThat(result.username()).isEqualTo("ana");
        assertThat(result.email()).isEqualTo("ana@example.test");
        assertThat(result.role()).isEqualTo("USER");
        assertThat(result.active()).isTrue();
    }

    @Test
    void rejectsDuplicateUsernameAndEmail() {
        var request = new RegisterRequest("ana", "ana@example.test", "Password!123", "Ana");
        when(repository.existsByUsernameIgnoreCase("ana")).thenReturn(true, false);
        assertThatThrownBy(() -> service.register(request)).isInstanceOfSatisfying(ResponseStatusException.class,
            error -> assertThat(error.getStatusCode()).isEqualTo(HttpStatus.CONFLICT));
        when(repository.existsByEmailIgnoreCase("ana@example.test")).thenReturn(true);
        assertThatThrownBy(() -> service.register(request)).isInstanceOf(ResponseStatusException.class);
        verify(repository, never()).save(any());
    }

    @Test
    void loginReturnsTokenAndRole() {
        account.setRole("ADMIN");
        when(repository.findByUsernameIgnoreCaseOrEmailIgnoreCase("ana", "ana")).thenReturn(Optional.of(account));
        when(passwords.matches("Password!123", "hash")).thenReturn(true);
        when(tokens.issue("ana", "ADMIN")).thenReturn("jwt");
        when(tokens.getTtlSeconds()).thenReturn(3600L);
        var result = service.login(new LoginRequest(" ana ", "Password!123"));
        assertThat(result.token()).isEqualTo("jwt");
        assertThat(result.user().role()).isEqualTo("ADMIN");
        assertThat(result.expiresInSeconds()).isEqualTo(3600);
    }

    @Test
    void rejectsMissingInactiveAndWrongPassword() {
        var request = new LoginRequest("ana", "wrong");
        when(repository.findByUsernameIgnoreCaseOrEmailIgnoreCase("ana", "ana"))
            .thenReturn(Optional.empty(), Optional.of(account), Optional.of(account));
        assertThatThrownBy(() -> service.login(request)).isInstanceOf(ResponseStatusException.class);
        account.setActive(false);
        assertThatThrownBy(() -> service.login(request)).isInstanceOf(ResponseStatusException.class);
        account.setActive(true);
        assertThatThrownBy(() -> service.login(request)).isInstanceOf(ResponseStatusException.class);
        verifyNoInteractions(tokens);
    }

    @Test
    void retrievesListsAndReportsUsers() {
        when(repository.findAll()).thenReturn(List.of(account));
        when(repository.findById(7L)).thenReturn(Optional.of(account));
        when(repository.findByUsernameIgnoreCase("ana")).thenReturn(Optional.of(account));
        when(repository.summarizeRoles()).thenReturn(List.<Object[]>of(new Object[]{"USER", true, 1L}));
        assertThat(service.all()).hasSize(1);
        assertThat(service.get(7L).username()).isEqualTo("ana");
        assertThat(service.getByUsername("ana").email()).isEqualTo("ana@example.test");
        assertThat(service.roleSummary()).containsExactly(new RoleSummary("USER", true, 1L));
        account.setActive(false);
        assertThatThrownBy(() -> service.getByUsername("ana")).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> service.getByUsername("missing")).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> service.get(99L)).isInstanceOf(ResponseStatusException.class);
    }

    @Test
    void ownerCanEditProfileAndAdminCanChangeStatus() {
        when(repository.findById(7L)).thenReturn(Optional.of(account));
        when(repository.save(account)).thenReturn(account);
        when(passwords.encode("NewPassword!123")).thenReturn("new-hash");
        var updated = service.update(7L, new UpdateRequest(" NEW@EXAMPLE.TEST ", "Ana Nueva", "NewPassword!123", null), "ana", false);
        assertThat(updated.email()).isEqualTo("new@example.test");
        assertThat(updated.displayName()).isEqualTo("Ana Nueva");
        assertThat(account.getPasswordHash()).isEqualTo("new-hash");
        var inactive = service.update(7L, new UpdateRequest("new@example.test", "Ana", "", false), "admin", true);
        assertThat(inactive.active()).isFalse();
        assertThat(account.getPasswordHash()).isEqualTo("new-hash");
        service.update(7L, new UpdateRequest("new@example.test", "Ana", null, null), "admin", true);
    }

    @Test
    void deniesUnauthorizedChangesAndDuplicateEmail() {
        when(repository.findById(7L)).thenReturn(Optional.of(account));
        var request = new UpdateRequest("ana@example.test", "Ana", null, null);
        assertThatThrownBy(() -> service.update(7L, request, "other", false)).isInstanceOf(ResponseStatusException.class);
        when(repository.existsByEmailIgnoreCase("other@example.test")).thenReturn(true);
        assertThatThrownBy(() -> service.update(7L, new UpdateRequest("other@example.test", "Ana", null, null), "ana", false))
            .isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> service.update(7L, new UpdateRequest("ana@example.test", "Ana", null, false), "ana", false))
            .isInstanceOfSatisfying(ResponseStatusException.class, e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN));
        verify(repository, never()).save(any());
    }

    @Test
    void deletesExistingUser() {
        when(repository.findById(7L)).thenReturn(Optional.of(account));
        service.delete(7L);
        verify(repository).delete(account);
    }
}
