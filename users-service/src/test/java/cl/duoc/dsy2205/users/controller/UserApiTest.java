package cl.duoc.dsy2205.users.controller;

import cl.duoc.dsy2205.users.dto.UserDtos.*;
import cl.duoc.dsy2205.users.security.SecurityConfig;
import cl.duoc.dsy2205.users.service.PasswordRecoveryService;
import cl.duoc.dsy2205.users.service.UserService;
import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest({AuthController.class, UserController.class})
@Import(SecurityConfig.class)
@TestPropertySource(properties="app.jwt-secret=test-only-signing-key-at-least-32-characters")
class UserApiTest {
    @Autowired MockMvc mvc;
    @MockitoBean UserService service;
    @MockitoBean PasswordRecoveryService recovery;
    final UserResponse user = new UserResponse(7L,"ana","ana@example.test","Ana","USER",true,LocalDateTime.now());

    @Test
    void authenticationEndpointsValidateAndReturnJson() throws Exception {
        when(service.register(any())).thenReturn(user);
        mvc.perform(post("/api/auth/register").contentType("application/json").content("""
            {"username":"ana","email":"ana@example.test","displayName":"Ana","password":"Password!123"}
            """)).andExpect(status().isCreated()).andExpect(jsonPath("$.username").value("ana"));
        mvc.perform(post("/api/auth/register").contentType("application/json").content("{}"))
            .andExpect(status().isBadRequest());
        when(service.login(any())).thenReturn(new LoginResponse("jwt","Bearer",3600,user));
        mvc.perform(post("/api/auth/login").contentType("application/json").content("""
            {"username":"ana","password":"Password!123"}
            """)).andExpect(status().isOk()).andExpect(jsonPath("$.token").value("jwt"));
        mvc.perform(post("/api/auth/recover").contentType("application/json").content("""
            {"email":"ana@example.test"}
            """)).andExpect(status().isAccepted());
        verify(recovery).request("ana@example.test");
        mvc.perform(post("/api/auth/reset-password").contentType("application/json")
            .content("{\"token\":\""+ "a".repeat(43)+"\",\"password\":\"Password!123\"}"))
            .andExpect(status().isNoContent());
        verify(recovery).reset("a".repeat(43),"Password!123");
        when(service.getByUsername("ana")).thenReturn(user);
        mvc.perform(get("/api/auth/me").with(member())).andExpect(status().isOk()).andExpect(jsonPath("$.id").value(7));
    }

    @Test
    void protectsProfilesAndAdministrativeOperations() throws Exception {
        when(service.get(7L)).thenReturn(user);
        when(service.all()).thenReturn(List.of(user));
        when(service.roleSummary()).thenReturn(List.of(new RoleSummary("USER",true,1)));
        mvc.perform(get("/api/users")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/users").with(member())).andExpect(status().isForbidden());
        mvc.perform(get("/api/users").with(admin())).andExpect(status().isOk()).andExpect(jsonPath("$[0].username").value("ana"));
        mvc.perform(get("/api/users/report/roles").with(admin())).andExpect(status().isOk());
        mvc.perform(get("/api/users/7").with(member())).andExpect(status().isOk());
        mvc.perform(get("/api/users/7").with(jwt().jwt(j->j.subject("other"))
            .authorities(new SimpleGrantedAuthority("ROLE_USER")))).andExpect(status().isForbidden());
        mvc.perform(get("/api/users/7").with(admin())).andExpect(status().isOk());
        when(service.update(eq(7L),any(),eq("ana"),eq(false))).thenReturn(user);
        mvc.perform(put("/api/users/7").with(member()).contentType("application/json").content("""
            {"email":"ana@example.test","displayName":"Ana"}
            """)).andExpect(status().isOk());
        mvc.perform(delete("/api/users/7").with(member())).andExpect(status().isForbidden());
        mvc.perform(delete("/api/users/7").with(admin())).andExpect(status().isNoContent());
        verify(service).delete(7L);
    }

    private static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.JwtRequestPostProcessor member() {
        return jwt().jwt(j->j.subject("ana")).authorities(new SimpleGrantedAuthority("ROLE_USER"));
    }

    private static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.JwtRequestPostProcessor admin() {
        return jwt().jwt(j->j.subject("admin")).authorities(new SimpleGrantedAuthority("ROLE_ADMIN"));
    }
}
